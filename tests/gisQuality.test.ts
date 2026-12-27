import { describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FeatureCollection } from 'geojson';
import { createApp } from '../server';
import { evaluateGeometryQuality } from '../src/gis/geometryQuality';
import { evaluateAttributeQuality } from '../src/gis/attributeQuality';
import { evaluateAdministrativeQuality } from '../src/gis/administrativeQuality';
import { evaluateProvenanceQuality } from '../src/gis/provenanceQuality';
import {
  computeDimensionScores,
  computeOverallQualityScore,
  DEFAULT_GIS_QUALITY_WEIGHTS,
  determineCertificationState,
  validateQualityWeights,
} from '../src/gis/qualityScoring';
import { GisQualityEngine } from '../src/gis/gisQualityEngine';
import type { GisLayerDefinition } from '../src/gis/gisLayers';

const VALID_SQUARE_FC: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'visakhapatnam',
      properties: { id: 'visakhapatnam', name: 'Visakhapatnam', year: '2024-01-01', area: 1116 },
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
};

describe('Phase 3 Stage 9 — GIS Quality Assurance & Certification Engine', () => {
  it('evaluates geometry quality, duplicate vertices, and distinguishes structural vs authoritative', () => {
    const report = evaluateGeometryQuality(VALID_SQUARE_FC, 'EPSG:4326', {
      authoritativeBoundaryVerified: false,
    });
    expect(report.geometryAvailable).toBe(true);
    expect(report.structurallyValid).toBe(true);
    expect(report.authoritativeBoundaryVerified).toBe(false);
    expect(report.issues.some((i) => i.code === 'STRUCTURAL_ONLY_NOT_AUTHORITATIVE')).toBe(true);

    const missingReport = evaluateGeometryQuality(null, 'EPSG:4326');
    expect(missingReport.geometryAvailable).toBe(false);
    expect(missingReport.structurallyValid).toBe(false);
  });

  it('evaluates attribute completeness, duplicate IDs, and type rules', () => {
    const ok = evaluateAttributeQuality(VALID_SQUARE_FC, {
      requiredFields: ['id', 'name'],
      numericFields: ['area'],
      dateFields: ['year'],
    });
    expect(ok.completenessPct).toBe(100);
    expect(ok.duplicateIdentifiers).toHaveLength(0);

    const badFc: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'dup-1',
          properties: { id: 'dup-1', name: '', area: 'not-a-num' },
          geometry: { type: 'Point', coordinates: [83.2, 17.7] },
        },
        {
          type: 'Feature',
          id: 'dup-1',
          properties: { id: 'dup-1', name: 'Test' },
          geometry: { type: 'Point', coordinates: [83.3, 17.8] },
        },
      ],
    };
    const bad = evaluateAttributeQuality(badFc, {
      requiredFields: ['id', 'name'],
      numericFields: ['area'],
    });
    expect(bad.duplicateIdentifiers).toEqual(['dup-1']);
    expect(bad.invalidNumericCount).toBe(1);
    expect(bad.missingMandatoryFields).toContain('name');
  });

  it('validates administrative consistency and preserves 680 vs 679 mandal discrepancy', () => {
    const districtAdmin = evaluateAdministrativeQuality('district');
    expect(districtAdmin.expectedDistrictCount).toBe(26);
    expect(districtAdmin.availableDistrictCount).toBe(26);
    expect(districtAdmin.expectedMandalCount).toBe(679);
    expect(districtAdmin.baselineReportedMandalCount).toBe(680);
    expect(
      districtAdmin.issues.some((i) => i.code === 'MANDAL_COUNT_DISCREPANCY_680_VS_679')
    ).toBe(true);

    const mandalAdmin = evaluateAdministrativeQuality('mandal');
    expect(mandalAdmin.availableMandalCount).toBe(0);
    expect(mandalAdmin.coverageGapCount).toBe(679);
    expect(mandalAdmin.consistent).toBe(false);
  });

  it('validates configurable quality weights and prevents missing datasets from scoring high', () => {
    expect(() => validateQualityWeights({ sourceReliability: 0.9 })).toThrow();
    const customWeights = validateQualityWeights({
      sourceReliability: 0.3,
      geometryValidity: 0.2,
      attributeCompleteness: 0.1,
      administrativeConsistency: 0.1,
      geographicCoverage: 0.1,
      temporalFreshness: 0.1,
      ingestionIntegrity: 0.1,
    });
    expect(customWeights.sourceReliability).toBe(0.3);

    const missingLayer: GisLayerDefinition = {
      id: 'layer-missing-test',
      name: 'Missing Layer',
      category: 'mandal-boundaries',
      geometryType: 'None',
      administrativeLevel: 'mandal',
      sourceName: 'Pending',
      dataClassification: 'MISSING',
      validationStatus: 'unavailable',
      crs: 'EPSG:4326',
      availabilityStatus: 'missing',
      geometryAvailable: false,
      description: 'Missing',
      knownLimitations: 'Missing',
    };
    const engine = new GisQualityEngine();
    const assessment = engine.assessLayer(missingLayer);
    expect(assessment.overallScore).toBe(0);
    expect(assessment.certificationState).toBe('QUALITY_FAILED');
    expect(assessment.certificationEligibleForOfficial).toBe(false);
  });

  it('never issues OFFICIALLY_VERIFIED without SHA-256, official attestation, and authoritative geometry', () => {
    const engine = new GisQualityEngine();
    const illustrativeLayer: GisLayerDefinition = {
      id: 'layer-admin-districts-26',
      name: 'AP 26 Districts (Illustrative)',
      category: 'administrative-boundaries',
      geometryType: 'Polygon',
      administrativeLevel: 'district',
      sourceName: 'Internal',
      dataClassification: 'ILLUSTRATIVE',
      validationStatus: 'unverified',
      lastUpdatedDate: '2026-12-27',
      crs: 'EPSG:4326',
      availabilityStatus: 'available',
      geometryAvailable: true,
      description: 'Illustrative',
      knownLimitations: 'Synthetic rings',
    };
    const illustrativeAssessment = engine.assessLayer(illustrativeLayer);
    expect(illustrativeAssessment.certificationState).toBe('QUALITY_PASSED_WITH_WARNINGS');
    expect(illustrativeAssessment.certificationEligibleForOfficial).toBe(false);

    const officialLayer: GisLayerDefinition = {
      ...illustrativeLayer,
      sourceName: 'Survey of India',
      sourceUrl: 'https://onlinemaps.surveyofindia.gov.in',
      dataClassification: 'OFFICIAL_VERIFIED',
      validationStatus: 'validated',
      dataVersion: 1,
      sha256: 'a'.repeat(64),
      ingestionLifecycle: {
        metadataRegistered: true,
        fileAcquired: true,
        geometryParsed: true,
        geometryValidated: true,
        administrativeRelationshipVerified: true,
        officialProvenanceVerified: true,
      },
    };
    const officialGeom = evaluateGeometryQuality(VALID_SQUARE_FC, 'EPSG:4326', {
      authoritativeBoundaryVerified: true,
    });
    const officialAttr = evaluateAttributeQuality(VALID_SQUARE_FC);
    const officialAdmin = evaluateAdministrativeQuality('district');
    const officialProv = evaluateProvenanceQuality(officialLayer, officialGeom, officialAdmin);
    const cert = determineCertificationState(
      officialLayer,
      officialGeom,
      officialAttr,
      officialAdmin,
      officialProv
    );
    expect(cert.state).toBe('OFFICIALLY_VERIFIED');
    expect(cert.eligibleForOfficial).toBe(true);

    const dims = computeDimensionScores(
      officialLayer,
      officialGeom,
      officialAttr,
      officialAdmin,
      officialProv
    );
    expect(computeOverallQualityScore(dims, DEFAULT_GIS_QUALITY_WEIGHTS)).toBeGreaterThan(80);
  });

  it('serves quality overview, layer detail, history, and Admin-only POST /api/v1/gis/quality/assess', async () => {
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

    const ov = await request(app).get('/api/v1/gis/quality/overview');
    expect(ov.status).toBe(200);
    expect(ov.body.overview.isOfficialGovernmentCertification).toBe(false);
    expect(ov.body.overview.totalLayers).toBe(17);

    const layerRes = await request(app).get('/api/v1/gis/quality/layers/layer-admin-districts-26');
    expect(layerRes.status).toBe(200);
    expect(layerRes.body.assessment.layerId).toBe('layer-admin-districts-26');

    const missingRes = await request(app).get('/api/v1/gis/quality/layers/no-such-layer');
    expect(missingRes.status).toBe(404);

    const unauthAssess = await request(app).post('/api/v1/gis/quality/assess').send({});
    expect(unauthAssess.status).toBe(401);

    const analystAssess = await request(app)
      .post('/api/v1/gis/quality/assess')
      .set('Authorization', 'Bearer analyst-token')
      .send({});
    expect(analystAssess.status).toBe(403);

    const badWeights = await request(app)
      .post('/api/v1/gis/quality/assess')
      .set('Authorization', 'Bearer admin-token')
      .send({ weights: { sourceReliability: 0.9 } });
    expect(badWeights.status).toBe(400);

    const adminAssess = await request(app)
      .post('/api/v1/gis/quality/assess')
      .set('Authorization', 'Bearer admin-token')
      .send({});
    expect(adminAssess.status).toBe(200);

    const hist = await request(app).get('/api/v1/gis/quality/history');
    expect(hist.status).toBe(200);
    expect(hist.body.history.length).toBe(1);
    expect(hist.body.history[0].triggeredBy).toBe('admin@ap.gov.in');
  });
});
