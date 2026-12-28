import type { Ch7IntegratedDataStore } from '../core/dataIntegrationLayer';
import { tagValue } from '../core/dataIntegrationLayer';
import type { District26Profile, MetricProvenance } from '../core/types';

function makeUnavailableProvenance(
  sourceId: string,
  sourceAuthority: string,
  unit: string,
  reportingPeriod: string,
  notes: string
): MetricProvenance {
  return {
    sourceId,
    sourceAuthority,
    datasetPath: 'UNAVAILABLE_OFFICIAL_DATA',
    sha256: 'UNAVAILABLE',
    unit,
    geographyLevel: '26 Districts (Pending Official Upload)',
    reportingPeriod,
    validationStatus: 'UNAVAILABLE_OFFICIAL_DATA',
    notes,
  };
}

function projectCompound(base: number, annualRatePct: number, years: number): number {
  return Math.round(base * Math.pow(1 + annualRatePct / 100, years));
}

export function buildAll26DistrictProfiles(store: Ch7IntegratedDataStore): District26Profile[] {
  const gddpSha = store.datasetShaMap['ch6_districts_26_gddp_2023_24'] ?? 'UNKNOWN';
  const masterSha = store.datasetShaMap['ch6_districts_26_master'] ?? 'UNKNOWN';
  const gisSha = store.datasetShaMap['ch6_ap_26_districts_dissolved'] ?? 'UNKNOWN';
  const livHarmSha = store.datasetShaMap['ch6_livestock_26_harmonization'] ?? 'UNKNOWN';
  const fisAvailSha = store.datasetShaMap['ch6_district_fiscal_availability'] ?? 'UNKNOWN';

  const gddpById = new Map(store.districts26Gddp2023_24.map((d) => [d.district26Id, d]));
  const oppById = new Map(
    store.advancedIntelligence.districtGapAndOpportunityMatrix.map((d) => [d.district26Id, d])
  );
  const livHarmById = new Map(store.livestock26Harmonization.map((d) => [d.district26Id, d]));
  const liv13SpecByLgd = new Map(
    store.advancedIntelligence.sectoralSpecialization.livestock13DistrictSpecialization2019.map(
      (l) => [l.oldDistrict13LgdCode, l]
    )
  );
  const fisAvailById = new Map(
    store.districtFiscalAvailability.map((f) => [f.district26Id, f])
  );
  const mandalsByNewLgd = new Map<number, number>();
  for (const m of store.mandalCrosswalkLgd) {
    if (m.newDistrict26LgdCode !== null) {
      mandalsByNewLgd.set(
        m.newDistrict26LgdCode,
        (mandalsByNewLgd.get(m.newDistrict26LgdCode) ?? 0) + 1
      );
    }
  }

  const stateFae = store.advancedIntelligence.sectoralSpecialization.stateVerified2024_25Fae;
  const stateAvgPci = store.advancedIntelligence.economicComparison2023_24.stateAvgPerCapitaRs;

  return store.districts26Master.map((master) => {
    const gddp = gddpById.get(master.districtId);
    const opp = oppById.get(master.districtId);
    const livHarm = livHarmById.get(master.districtId);
    const fisAvail = fisAvailById.get(master.districtId);

    if (!gddp || !opp || !livHarm || !fisAvail) {
      throw new Error(`Incomplete Chapter 6 canonical record for district: ${master.districtId}`);
    }

    const desProvBase = (unit: string, notes?: string): MetricProvenance => ({
      sourceId: 'CH6-ECON-01',
      sourceAuthority: 'Directorate of Economics & Statistics (DES), Govt. of Andhra Pradesh',
      datasetPath: 'ch6/data/cleaned/ap_26_districts_gddp_2023_24.json',
      sha256: gddpSha,
      unit,
      geographyLevel: '26 Districts (April 2022 Canonical)',
      reportingPeriod: 'FY 2023–24 (Current Prices)',
      validationStatus: 'VERIFIED_OFFICIAL',
      notes,
    });

    const gisProv: MetricProvenance = {
      sourceId: 'CH6-GIS-01',
      sourceAuthority: 'APSAC / AP Gazette Dissolved EPSG:4326 Boundaries',
      datasetPath: 'ch6/data/cleaned/ap_26_districts_dissolved_epsg4326.geojson',
      sha256: gisSha,
      unit: 'Sq. Km (Spherical Geodesic)',
      geographyLevel: '26 Districts (EPSG:4326)',
      reportingPeriod: '2022–2025',
      validationStatus: 'VERIFIED_DERIVED',
      notes: 'Computed via JPL spherical geodesic area from dissolved official polygon rings.',
    };

    const densityProv: MetricProvenance = {
      sourceId: 'CH6-ECON-01+CH6-GIS-01',
      sourceAuthority: 'Derived from DES 2023–24 GDDP / Dissolved Official GIS Area',
      datasetPath: 'ch6/data/model-ready/advanced_economic_intelligence.json',
      sha256: store.datasetShaMap['ch6_advanced_economic_intelligence'] ?? masterSha,
      unit: 'INR Crore per Sq. Km',
      geographyLevel: '26 Districts',
      reportingPeriod: 'FY 2023–24',
      validationStatus: 'VERIFIED_DERIVED',
    };

    const predecessor13Districts = master.predecessor13Names.map((name, idx) => ({
      oldDistrict13Name: name,
      oldDistrict13LgdCode: master.predecessor13LgdCodes[idx] ?? 0,
    }));

    // Match historical splits involving this district or its parent
    const lowerName = master.canonicalName.toLowerCase();
    const historicalSplitEvents = store.historicalSplitsAp
      .filter(
        (ev) =>
          ev.childDistrict.toLowerCase().includes(lowerName) ||
          ev.parentDistrict.toLowerCase().includes(lowerName) ||
          master.predecessor13Names.some((p) =>
            ev.parentDistrict.toLowerCase().includes(p.toLowerCase())
          )
      )
      .slice(0, 8)
      .map((ev) => ({
        year: ev.year,
        parentDistrict: ev.parentDistrict,
        childDistrict: ev.childDistrict,
      }));

    // Determine dominant parent livestock profile without fabricating 26-district counts
    const parentLivProfiles = master.predecessor13LgdCodes
      .map((code) => liv13SpecByLgd.get(code)?.dominantSpeciesProfile)
      .filter((v): v is string => Boolean(v));
    const dominantParentLivestockProfile =
      parentLivProfiles.length > 0
        ? parentLivProfiles.join(' / ')
        : 'Parent 13-District Reference Available';

    // Development gaps grounded strictly in verified metrics & disclosed data gaps
    const developmentGaps: string[] = [];
    if (opp.pciGapVsStateAvgPct < -25) {
      developmentGaps.push(
        `Severe per-capita GDP lag: ${opp.pciGapVsStateAvgPct}% below AP state average (Rs ${opp.perCapitaGdp2023_24Rs.toLocaleString('en-IN')} vs Rs ${stateAvgPci.toLocaleString('en-IN')}).`
      );
    } else if (opp.pciGapVsStateAvgPct < 0) {
      developmentGaps.push(
        `Moderate per-capita GDP gap: ${opp.pciGapVsStateAvgPct}% below AP state average.`
      );
    } else {
      developmentGaps.push(
        `Per-capita GDP outperforms AP average by +${opp.pciGapVsStateAvgPct}%; focus shifts to productivity diversification and spatial spillover.`
      );
    }
    if (opp.economicDensityCrPerSqKm < 6) {
      developmentGaps.push(
        `Low spatial economic density (Rs ${opp.economicDensityCrPerSqKm} Cr/sq km vs AP mean Rs 8.68 Cr/sq km), indicating rural/dispersed infrastructure requirements.`
      );
    }
    if (master.lgdVillagesCount > 900) {
      developmentGaps.push(
        `High village dispersion (${master.lgdVillagesCount.toLocaleString('en-IN')} LGD villages across ${master.gazetteMandals2022} Gazette mandals) requiring last-mile rural connectivity.`
      );
    }
    const indiaPci = store.advancedIntelligence.economicComparison2023_24.indiaPerCapita2023_24Rs;
    const pciRatioVsIndia = Math.round((gddp.perCapitaGdpRs / indiaPci) * 100) / 100;
    if (pciRatioVsIndia < 1.0) {
      developmentGaps.push(
        `Per-capita output trails the All-India 2023–24 benchmark (${pciRatioVsIndia}x of Rs 2,15,935).`
      );
    }

    const economicRisks: string[] = [
      'State fiscal constraint: AP fiscal deficit (4.4% GSDP in 2023–24 Actuals; 4.6% in 2024–25 RE) exceeds 3.5% FRBM ceiling, with 51% historical capex execution (2017–2023).',
    ];
    if (opp.economicDensityCrPerSqKm > 25) {
      economicRisks.push(
        'High spatial concentration exposes district output to urban land-cost escalation, industrial corridor bottlenecks, and coastal cyclone resilience risks.'
      );
    } else if (master.region === 'Rayalaseema') {
      economicRisks.push(
        'Semi-arid rainfall variability across Rayalaseema affects agriculture and small-ruminant pastoral resilience; irrigation execution is critical.'
      );
    } else if (master.region === 'North Andhra' && opp.pciGapVsStateAvgPct < -30) {
      economicRisks.push(
        'Terrain/agency dispersion and narrow formal industrial base increase out-migration and public-transfer dependency risk.'
      );
    }
    economicRisks.push(
      'Data visibility risk: district-level CFMS capex, ASI industrial output, and PLFS labour series are unavailable from open portals and must be ingested before binding capital allocation.'
    );

    const investmentOpportunities: string[] = [];
    if (opp.pciGapVsStateAvgPct >= 20) {
      investmentOpportunities.push(
        `High-density anchor hub (GDDP Rank #${opp.gddpRank}, PCI Rank #${opp.pciRank}): strong absorption capacity for Services/IT, precision manufacturing, and logistics parks.`
      );
    } else if (opp.pciGapVsStateAvgPct >= -10) {
      investmentOpportunities.push(
        `Upper-middle growth pole (Rs ${gddp.nominalGddpCr.toLocaleString('en-IN')} Cr base): well positioned for agro-processing, industrial ancillary clusters, and corridor logistics.`
      );
    } else {
      investmentOpportunities.push(
        `Catch-up catalytic zone (${opp.developmentTier}): high marginal impact for agro-livestock value chains, renewable energy parks, MSME clusters, and social infrastructure.`
      );
    }
    investmentOpportunities.push(
      `Parent-13 livestock context (${dominantParentLivestockProfile}): dairy/small-ruminant processing opportunities subject to mandal-level DAHD verification.`
    );

    // Conditional 2034 & 2047 scenario anchors (11-year & 24-year horizon from FY 2023-24 baseline)
    // Differential rates aligned strictly with Chapter 6 engine (+0.35pp for Frontrunners, -0.25pp for Catch-Up, 0 for Middle)
    const tierAdj =
      opp.developmentTier.startsWith('Frontrunner')
        ? 0.35
        : opp.developmentTier.startsWith('Catch-Up')
        ? -0.25
        : 0;
    const consRate = 6.2 + tierAdj;
    const baseRate = 7.8 + tierAdj;
    const optRate = 10.2 + tierAdj;

    return {
      districtId: master.districtId,
      districtName: master.canonicalName,
      lgdDistrictCode: master.lgdDistrictCode,
      region: master.region,
      developmentTier: opp.developmentTier,
      gddp2023_24Cr: tagValue(gddp.nominalGddpCr, desProvBase('INR Crore')),
      perCapitaGdp2023_24Rs: tagValue(gddp.perCapitaGdpRs, desProvBase('INR')),
      stateSharePct: tagValue(gddp.stateSharePct, desProvBase('% of State GDDP')),
      impliedPopulationLakhs: tagValue(
        gddp.impliedPopulationLakhs,
        desProvBase('Lakhs (Derived = GDDP / PCI)', 'Implied from official DES GDDP and PCI.')
      ),
      gddpRank: opp.gddpRank,
      pciRank: opp.pciRank,
      pciGapVsStateAvgRs: opp.pciGapVsStateAvgRs,
      pciGapVsStateAvgPct: opp.pciGapVsStateAvgPct,
      pciRatioVsIndia,
      geoAreaSqKm: tagValue(opp.geoAreaSqKm, gisProv),
      economicDensityCrPerSqKm: tagValue(opp.economicDensityCrPerSqKm, densityProv),
      centroidLngLat: master.centroidLngLat,
      gazetteMandals2022: master.gazetteMandals2022,
      lgdActiveMandals: mandalsByNewLgd.get(master.lgdDistrictCode) ?? master.lgdMatchedMandals,
      lgdVillagesCount: master.lgdVillagesCount,
      villagesPer100SqKm: opp.villagesPer100SqKm,
      census2001Code: master.census2001Code,
      census2011Code: master.census2011Code,
      predecessor13Districts,
      historicalSplitEvents,
      post2025EvolutionNote: master.post2025Note,
      sectoralAvailability: {
        stateVerified2024_25Fae: {
          agricultureSharePct: stateFae.agricultureSharePct,
          industrySharePct: stateFae.industrySharePct,
          servicesSharePct: stateFae.servicesSharePct,
        },
        districtAgricultureGvaCr: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'DES Govt. of AP',
            'INR Crore',
            'FY 2023–24 / 2024–25',
            '26-district sectoral GVA tables require official DES Excel annexures; state shares are NOT applied proportionally.'
          )
        ),
        districtIndustryGvaCr: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'DES Govt. of AP / MoSPI ASI',
            'INR Crore',
            'FY 2023–24 / 2024–25',
            '26-district industrial GVA & ASI factory output remain unavailable pending official departmental upload.'
          )
        ),
        districtServicesGvaCr: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'DES Govt. of AP',
            'INR Crore',
            'FY 2023–24 / 2024–25',
            '26-district tertiary/services GVA remains unavailable pending official DES Excel annexures.'
          )
        ),
      },
      livestock: {
        district26Actual2019: tagValue<number>(null, {
          sourceId: 'CH6-LIV-02',
          sourceAuthority: 'DAHD / AP Directorate of Animal Husbandry',
          datasetPath: 'ch6/data/derived/livestock_26_district_harmonization.json',
          sha256: livHarmSha,
          unit: 'Animal Headcount',
          geographyLevel: '26 Districts (Unavailable Pending Mandal Microdata)',
          reportingPeriod: '20th Livestock Census (2019)',
          validationStatus: 'UNAVAILABLE_OFFICIAL_DATA',
          notes: livHarm.methodologyNote,
        }),
        splitComplexity: livHarm.splitComplexity,
        parent13EnvelopeTotalMax:
          livHarm.parent13EnvelopeCattleMax +
          livHarm.parent13EnvelopeBuffaloMax +
          livHarm.parent13EnvelopeSheepMax +
          livHarm.parent13EnvelopeGoatMax,
        parent13EnvelopeBySpecies: {
          cattleMax: livHarm.parent13EnvelopeCattleMax,
          buffaloMax: livHarm.parent13EnvelopeBuffaloMax,
          sheepMax: livHarm.parent13EnvelopeSheepMax,
          goatMax: livHarm.parent13EnvelopeGoatMax,
        },
        dominantParentLivestockProfile,
        methodologyNote: livHarm.methodologyNote,
      },
      fiscal: {
        districtAuditedRevenueCr: tagValue<number>(null, {
          sourceId: 'CH6-FIS-03',
          sourceAuthority: 'AP Finance Department (CFMS)',
          datasetPath: 'ch6/data/derived/district_fiscal_availability.json',
          sha256: fisAvailSha,
          unit: 'INR Crore',
          geographyLevel: '26 Districts (Treasury Level)',
          reportingPeriod: 'FY 2022–23 to FY 2025–26',
          validationStatus: 'UNAVAILABLE_OFFICIAL_DATA',
          notes: 'Audited district treasury revenue ledgers are not published as open machine-readable tables.',
        }),
        districtAuditedCapexCr: tagValue<number>(null, {
          sourceId: 'CH6-FIS-03',
          sourceAuthority: 'AP Finance Department (CFMS)',
          datasetPath: 'ch6/data/derived/district_fiscal_availability.json',
          sha256: fisAvailSha,
          unit: 'INR Crore',
          geographyLevel: '26 Districts (Treasury Level)',
          reportingPeriod: 'FY 2022–23 to FY 2025–26',
          validationStatus: 'UNAVAILABLE_OFFICIAL_DATA',
          notes: 'Audited district treasury capital outlays remain null pending CFMS export.',
        }),
        districtAuditedSchemeSpendCr: tagValue<number>(null, {
          sourceId: 'CH6-FIS-03',
          sourceAuthority: 'AP Finance Department (CFMS)',
          datasetPath: 'ch6/data/derived/district_fiscal_availability.json',
          sha256: fisAvailSha,
          unit: 'INR Crore',
          geographyLevel: '26 Districts (Treasury Level)',
          reportingPeriod: 'FY 2022–23 to FY 2025–26',
          validationStatus: 'UNAVAILABLE_OFFICIAL_DATA',
          notes: 'Audited district welfare & scheme disbursements remain null pending CFMS export.',
        }),
        stateContextNote:
          'State budget verified (2024–25 BE Net Exp Rs 2,69,928 Cr; Capex Rs 32,713 Cr; 2025–26 BE Total Exp Rs 3,22,359 Cr; Fiscal Deficit 4.4% GSDP).',
        identifiableStateProjectsNote: fisAvail.identifiableStateProjectsNote,
      },
      infrastructure: {
        mappedLgdVillages: master.lgdVillagesCount,
        economicDensityCrPerSqKm: opp.economicDensityCrPerSqKm,
        roadDensityKmPer100SqKm: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'MoRTH / AP R&B Department',
            'Km per 100 Sq. Km',
            'Pending Official Upload',
            '26-district road length & highway density await official MoRTH/AP R&B dataset.'
          )
        ),
        portThroughputMmt: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'AP Maritime Board / Ministry of Ports',
            'Million Metric Tonnes (MMT)',
            'Pending Official Upload',
            'Annual port cargo throughput by coastal district awaits AP Maritime Board tables.'
          )
        ),
      },
      employmentAndSocial: {
        impliedPopulationLakhs: gddp.impliedPopulationLakhs,
        plfsLfprPct: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'MoSPI PLFS',
            '% Labour Force Participation Rate',
            'Pending Official Upload',
            'District-level PLFS LFPR, WPR, and unemployment rate remain unavailable.'
          )
        ),
        udiseGerSecondaryPct: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'Ministry of Education UDISE+',
            '% Gross Enrolment Ratio',
            'Pending Official Upload',
            '26-district UDISE+ school enrolment & PTR metrics await official download.'
          )
        ),
        nfhs5ImrPer1000: tagValue<number>(
          null,
          makeUnavailableProvenance(
            'CH6-ECON-02',
            'MoHFW NFHS-5 / HMIS',
            'Per 1,000 Live Births',
            'Pending Official Upload',
            '26-district health indicators require harmonised NFHS-5/HMIS official exports.'
          )
        ),
      },
      developmentGaps,
      economicRisks,
      investmentOpportunities,
      conditionalForecasts: {
        conservative2034RealCr: projectCompound(gddp.nominalGddpCr, consRate, 11),
        baseline2034RealCr: projectCompound(gddp.nominalGddpCr, baseRate, 11),
        optimistic2034RealCr: projectCompound(gddp.nominalGddpCr, optRate, 11),
        conservative2047RealCr: projectCompound(gddp.nominalGddpCr, consRate, 24),
        baseline2047RealCr: projectCompound(gddp.nominalGddpCr, baseRate, 24),
        optimistic2047RealCr: projectCompound(gddp.nominalGddpCr, optRate, 24),
        uncertaintyDisclosure:
          'Conditional constant-price FY 2023–24 scenario projections (±12%–18% by 2034; ±24%–35% by 2047). Not guaranteed forecasts.',
      },
    };
  });
}
