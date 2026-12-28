import { describe, expect, it } from 'vitest';
import request from 'supertest';
import zlib from 'node:zlib';
import { createApp } from '../server';
import {
  getGisSourceRegistry,
  getGisSourcesSummary,
} from '../src/gis/gisSourceRegistry';
import {
  computeGisSha256,
  GisIngestionPipeline,
  validateGisFilename,
} from '../src/gis/gisIngestionPipeline';
import { GisLayerRegistryService } from '../src/gis/gisLayerService';

function buildMinimalZip(entries: Array<{ name: string; content: Buffer; deflate?: boolean }>): Buffer {
  const parts: Buffer[] = [];
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const compressed = entry.deflate ? zlib.deflateRawSync(entry.content) : entry.content;
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4); // version
    header.writeUInt16LE(0, 6); // flags
    header.writeUInt16LE(entry.deflate ? 8 : 0, 8); // compression method
    header.writeUInt16LE(0, 10);
    header.writeUInt16LE(0, 12);
    header.writeUInt32LE(0, 14); // crc32 omitted in minimal test fixture
    header.writeUInt32LE(compressed.length, 18);
    header.writeUInt32LE(entry.content.length, 22);
    header.writeUInt16LE(nameBuf.length, 26);
    header.writeUInt16LE(0, 28);
    parts.push(header, nameBuf, compressed);
  }
  return Buffer.concat(parts);
}

const VALID_AP_DISTRICT_GEOJSON = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'visakhapatnam',
      properties: { id: 'visakhapatnam', name: 'Visakhapatnam' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [83.1, 17.6],
            [83.4, 17.6],
            [83.4, 17.9],
            [83.1, 17.9],
            [83.1, 17.6],
          ],
        ],
      },
    },
  ],
});

const VALID_AP_DISTRICT_GEOJSON_V2 = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'visakhapatnam',
      properties: { id: 'visakhapatnam', name: 'Visakhapatnam' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [83.12, 17.62],
            [83.42, 17.62],
            [83.42, 17.92],
            [83.12, 17.92],
            [83.12, 17.62],
          ],
        ],
      },
    },
  ],
});

describe('Phase 3 Stage 8 — Official GIS Source Registry & Ingestion Pipeline', () => {
  it('registers official and supplementary GIS sources without false OFFICIAL_VERIFIED claims', () => {
    const sources = getGisSourceRegistry();
    const summary = getGisSourcesSummary();

    expect(sources.length).toBeGreaterThanOrEqual(10);
    expect(summary.totalSources).toBe(sources.length);
    expect(summary.byClassification.OFFICIAL_VERIFIED).toBe(0);
    expect(summary.byClassification.MISSING).toBeGreaterThan(0);
  });

  it('ingests valid GeoJSON, computes SHA-256, bbox, and admin match, keeping pending without attestation', () => {
    const pipeline = new GisIngestionPipeline();
    const report = pipeline.ingest('geojson', VALID_AP_DISTRICT_GEOJSON, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'SoI Official AP District Sample',
      sourceName: 'Survey of India',
      sourceUrl: 'https://onlinemaps.surveyofindia.gov.in',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'soi_ap_districts.geojson',
      license: 'SoI Open Series',
      adminOfficialAttestation: false,
    });

    expect(report.accepted).toBe(true);
    expect(report.sha256).toBe(computeGisSha256(VALID_AP_DISTRICT_GEOJSON));
    expect(report.featureCount).toBe(1);
    expect(report.withinAndhraPradeshBounds).toBe(true);
    expect(report.adminMatchCount).toBe(1);
    expect(report.lifecycle.geometryValidated).toBe(true);
    expect(report.lifecycle.administrativeRelationshipVerified).toBe(true);
    expect(report.lifecycle.officialProvenanceVerified).toBe(false);
    expect(report.resultingClassification).toBe('OFFICIAL_PENDING_VALIDATION');
  });

  it('grants OFFICIAL_VERIFIED only when adminOfficialAttestation is true and caps OSM at DERIVED_FROM_OFFICIAL', () => {
    const pipeline = new GisIngestionPipeline();
    const officialReport = pipeline.ingest('geojson', VALID_AP_DISTRICT_GEOJSON, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'SoI Verified District',
      sourceName: 'Survey of India',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'soi_verified.geojson',
      license: 'SoI Open Series',
      adminOfficialAttestation: true,
    });
    expect(officialReport.resultingClassification).toBe('OFFICIAL_VERIFIED');
    expect(officialReport.lifecycle.officialProvenanceVerified).toBe(true);

    const osmReport = pipeline.ingest('geojson', VALID_AP_DISTRICT_GEOJSON_V2, {
      layerId: 'layer-roads-osm',
      datasetName: 'OSM Supplementary Layer',
      sourceName: 'OpenStreetMap',
      sourceType: 'osm_supplementary',
      administrativeLevel: 'state',
      crs: 'EPSG:4326',
      originalFileName: 'osm_roads.geojson',
      license: 'ODbL 1.0',
      adminOfficialAttestation: true,
    });
    expect(osmReport.resultingClassification).toBe('DERIVED_FROM_OFFICIAL');
    expect(osmReport.lifecycle.officialProvenanceVerified).toBe(false);
  });

  it('enforces duplicate checksum rejection and versioned replacement', () => {
    const pipeline = new GisIngestionPipeline();
    const first = pipeline.ingest('geojson', VALID_AP_DISTRICT_GEOJSON, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'V1',
      sourceName: 'SoI',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'v1.geojson',
      license: 'SoI',
    });
    expect(first.accepted).toBe(true);
    expect(first.dataVersion).toBe(1);

    const dup = pipeline.ingest('geojson', VALID_AP_DISTRICT_GEOJSON, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'V1 Dup',
      sourceName: 'SoI',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'v1_dup.geojson',
      license: 'SoI',
    });
    expect(dup.accepted).toBe(false);
    expect(dup.duplicateChecksum).toBe(true);

    const conflict = pipeline.ingest('geojson', VALID_AP_DISTRICT_GEOJSON_V2, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'V2 No Flag',
      sourceName: 'SoI',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'v2.geojson',
      license: 'SoI',
      replaceVersion: false,
    });
    expect(conflict.accepted).toBe(false);
    expect(conflict.versionConflict).toBe(true);

    const replaced = pipeline.ingest('geojson', VALID_AP_DISTRICT_GEOJSON_V2, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'V2 Replaced',
      sourceName: 'SoI',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'v2.geojson',
      license: 'SoI',
      replaceVersion: true,
    });
    expect(replaced.accepted).toBe(true);
    expect(replaced.dataVersion).toBe(2);
    expect(pipeline.getVersionHistory('layer-admin-districts-26')).toHaveLength(2);
  });

  it('validates CSV coordinates, duplicate feature IDs, and unsupported binary formats', () => {
    const pipeline = new GisIngestionPipeline();
    const csv = 'id,name,lat,lng\nport-1,Kakinada Port,16.95,82.25\nport-2,Krishnapatnam,14.25,80.12';
    const csvReport = pipeline.ingest('csv', csv, {
      layerId: 'layer-ports-ap',
      datasetName: 'AP Ports CSV',
      sourceName: 'APMB',
      sourceType: 'official_government',
      administrativeLevel: 'hub',
      crs: 'EPSG:4326',
      originalFileName: 'ports.csv',
      license: 'Public',
    });
    expect(csvReport.accepted).toBe(true);
    expect(csvReport.featureCount).toBe(2);

    const shpReport = pipeline.ingest('shapefile', Buffer.from([0x00, 0x00, 0x27, 0x0a]), {
      layerId: 'layer-admin-districts-26',
      datasetName: 'Raw SHP',
      sourceName: 'SoI',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'districts.shp',
      license: 'SoI',
    });
    expect(shpReport.accepted).toBe(false);
    expect(shpReport.errors[0]).toContain('Convert to RFC 7946 GeoJSON');
  });

  it('prevents ZIP path traversal and disallowed file types while accepting safe deflated GeoJSON ZIPs', () => {
    expect(validateGisFilename('../evil.geojson', 'geojson').valid).toBe(false);

    const pipeline = new GisIngestionPipeline();
    const traversalZip = buildMinimalZip([
      { name: '../../etc/passwd.geojson', content: Buffer.from(VALID_AP_DISTRICT_GEOJSON) },
    ]);
    const traversalReport = pipeline.ingest('zip', traversalZip, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'Evil ZIP',
      sourceName: 'Test',
      sourceType: 'analytical_estimated',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'evil.zip',
      license: 'Test',
    });
    expect(traversalReport.accepted).toBe(false);
    expect(traversalReport.errors[0]).toContain('Unsafe ZIP entry path');

    const safeZip = buildMinimalZip([
      { name: 'districts.geojson', content: Buffer.from(VALID_AP_DISTRICT_GEOJSON), deflate: true },
    ]);
    const safeReport = pipeline.ingest('zip', safeZip, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'Safe Deflated ZIP',
      sourceName: 'Survey of India',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'safe.zip',
      license: 'SoI',
      adminOfficialAttestation: true,
    });
    expect(safeReport.accepted).toBe(true);
    expect(safeReport.featureCount).toBe(1);

    const layerService = new GisLayerRegistryService();
    const updated = layerService.applyIngestedDataset(safeReport, {
      layerId: 'layer-admin-districts-26',
      datasetName: 'Safe Deflated ZIP',
      sourceName: 'Survey of India',
      sourceType: 'official_government',
      administrativeLevel: 'district',
      crs: 'EPSG:4326',
      originalFileName: 'safe.zip',
      license: 'SoI',
    });
    expect(updated?.dataVersion).toBe(1);
    expect(updated?.featureCount).toBe(1);
    expect(updated?.dataClassification).toBe('OFFICIAL_VERIFIED');
  });

  it('enforces Admin-only authorization on POST /api/v1/gis/ingest and exposes GET /api/v1/gis/sources', async () => {
    const app = createApp({
      requireAuth: true,
      verifyAuthToken: async (token: string) => {
        if (token === 'admin-token') {
          return { uid: 'u-admin', email: 'admin@ap.gov.in', emailVerified: true, role: 'Admin' };
        }
        if (token === 'analyst-token') {
          return { uid: 'u-analyst', email: 'analyst@ap.gov.in', emailVerified: true, role: 'Analyst' };
        }
        return null;
      },
    });

    const sourcesRes = await request(app).get('/api/v1/gis/sources');
    expect(sourcesRes.status).toBe(200);
    expect(sourcesRes.body.sources.length).toBeGreaterThanOrEqual(10);

    const body = {
      format: 'geojson',
      payload: VALID_AP_DISTRICT_GEOJSON,
      metadata: {
        layerId: 'layer-admin-districts-26',
        datasetName: 'API Ingest Test',
        sourceName: 'Survey of India',
        sourceType: 'official_government',
        administrativeLevel: 'district',
        crs: 'EPSG:4326',
        originalFileName: 'api_districts.geojson',
        license: 'SoI',
      },
    };

    const unauth = await request(app).post('/api/v1/gis/ingest').send(body);
    expect(unauth.status).toBe(401);

    const analyst = await request(app)
      .post('/api/v1/gis/ingest')
      .set('Authorization', 'Bearer analyst-token')
      .send(body);
    expect(analyst.status).toBe(403);

    const admin = await request(app)
      .post('/api/v1/gis/ingest')
      .set('Authorization', 'Bearer admin-token')
      .send(body);
    expect(admin.status).toBe(200);
    expect(admin.body.report.accepted).toBe(true);
  });
});
