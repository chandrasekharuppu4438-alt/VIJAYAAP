import type { FeatureCollection } from 'geojson';
import type {
  AttributeQualityReport,
  AttributeValidationRules,
  QualityIssue,
} from './gisQualityTypes';

const DEFAULT_RULES: AttributeValidationRules = {
  requiredFields: ['id', 'name'],
  numericFields: [],
  dateFields: [],
  allowedCategories: {},
};

export function evaluateAttributeQuality(
  featureCollection: FeatureCollection | null,
  rules: AttributeValidationRules = DEFAULT_RULES
): AttributeQualityReport {
  if (!featureCollection || featureCollection.features.length === 0) {
    return {
      evaluated: false,
      featureCount: 0,
      completenessPct: 0,
      missingMandatoryFields: [...(rules.requiredFields ?? [])],
      nullValueCount: 0,
      duplicateIdentifiers: [],
      invalidNumericCount: 0,
      invalidDateCount: 0,
      unexpectedCategoryCount: 0,
      issues: [
        {
          code: 'ATTRIBUTES_UNAVAILABLE',
          severity: 'error',
          category: 'attribute',
          message: 'No features available to evaluate attribute completeness.',
        },
      ],
    };
  }

  const requiredFields = rules.requiredFields ?? ['id', 'name'];
  const numericFields = rules.numericFields ?? [];
  const dateFields = rules.dateFields ?? [];
  const allowedCategories = rules.allowedCategories ?? {};

  const issues: QualityIssue[] = [];
  const missingMandatorySet = new Set<string>();
  const seenIds = new Set<string>();
  const duplicateIdentifiers: string[] = [];

  let totalChecks = 0;
  let passedChecks = 0;
  let nullValueCount = 0;
  let invalidNumericCount = 0;
  let invalidDateCount = 0;
  let unexpectedCategoryCount = 0;

  for (let i = 0; i < featureCollection.features.length; i++) {
    const feat = featureCollection.features[i];
    const props = (feat.properties ?? {}) as Record<string, unknown>;

    const rawId = feat.id !== undefined && feat.id !== null ? feat.id : props.id;
    const idStr = rawId !== undefined && rawId !== null ? String(rawId).trim() : '';
    if (idStr) {
      if (seenIds.has(idStr)) {
        duplicateIdentifiers.push(idStr);
      } else {
        seenIds.add(idStr);
      }
    }

    for (const field of requiredFields) {
      totalChecks += 1;
      const val = field === 'id' ? (idStr || props[field]) : props[field];
      if (val === undefined || val === null || String(val).trim() === '') {
        missingMandatorySet.add(field);
        nullValueCount += 1;
      } else {
        passedChecks += 1;
      }
    }

    for (const numField of numericFields) {
      if (numField in props && props[numField] !== undefined && props[numField] !== null) {
        totalChecks += 1;
        const num = Number(props[numField]);
        if (!Number.isFinite(num)) {
          invalidNumericCount += 1;
        } else {
          passedChecks += 1;
        }
      }
    }

    for (const dateField of dateFields) {
      if (dateField in props && props[dateField] !== undefined && props[dateField] !== null) {
        totalChecks += 1;
        const parsed = Date.parse(String(props[dateField]));
        if (Number.isNaN(parsed)) {
          invalidDateCount += 1;
        } else {
          passedChecks += 1;
        }
      }
    }

    for (const [catField, allowed] of Object.entries(allowedCategories)) {
      if (catField in props && props[catField] !== undefined && props[catField] !== null) {
        totalChecks += 1;
        if (!allowed.includes(String(props[catField]))) {
          unexpectedCategoryCount += 1;
        } else {
          passedChecks += 1;
        }
      }
    }
  }

  const missingMandatoryFields = Array.from(missingMandatorySet);
  if (missingMandatoryFields.length > 0) {
    issues.push({
      code: 'MISSING_MANDATORY_ATTRIBUTES',
      severity: 'error',
      category: 'attribute',
      message: `Missing or null mandatory attribute(s): ${missingMandatoryFields.join(', ')}.`,
      affectedCount: nullValueCount,
    });
  }
  if (duplicateIdentifiers.length > 0) {
    issues.push({
      code: 'DUPLICATE_FEATURE_IDS',
      severity: 'error',
      category: 'attribute',
      message: `Duplicate feature identifier(s): ${duplicateIdentifiers.join(', ')}.`,
      affectedCount: duplicateIdentifiers.length,
    });
  }
  if (invalidNumericCount > 0) {
    issues.push({
      code: 'INVALID_NUMERIC_VALUES',
      severity: 'error',
      category: 'attribute',
      message: `${invalidNumericCount} non-finite or invalid numeric attribute value(s).`,
      affectedCount: invalidNumericCount,
    });
  }
  if (invalidDateCount > 0) {
    issues.push({
      code: 'INVALID_DATE_VALUES',
      severity: 'warning',
      category: 'attribute',
      message: `${invalidDateCount} invalid date string(s) detected.`,
      affectedCount: invalidDateCount,
    });
  }
  if (unexpectedCategoryCount > 0) {
    issues.push({
      code: 'UNEXPECTED_CATEGORY_VALUES',
      severity: 'warning',
      category: 'attribute',
      message: `${unexpectedCategoryCount} unexpected categorical value(s) detected.`,
      affectedCount: unexpectedCategoryCount,
    });
  }

  const completenessPct =
    totalChecks > 0 ? Number(((passedChecks / totalChecks) * 100).toFixed(2)) : 100;

  return {
    evaluated: true,
    featureCount: featureCollection.features.length,
    completenessPct,
    missingMandatoryFields,
    nullValueCount,
    duplicateIdentifiers,
    invalidNumericCount,
    invalidDateCount,
    unexpectedCategoryCount,
    issues,
  };
}
