import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultDataDir = fileURLToPath(new URL('../../data/census', import.meta.url));

export const ATTRIBUTION_FALLBACK =
  'Office of the Registrar General & Census Commissioner, India (ORGI) via data.gov.in under Government Open Data License - India (GODL, https://www.data.gov.in/government-open-data-license-india)';

const VALID_STRATA = ['total', 'rural', 'urban', 'all'];
const VALID_URBANIZATION = ['mixed', '100_percent_urban', '100_percent_rural'];
const VALID_DISTRICT_SORTS = ['code', 'name', 'population', 'literacy_rate', 'sex_ratio'];
const VALID_STATE_SORTS = ['code', 'name', 'population', 'literacy_rate', 'sex_ratio', 'districts'];
const VALID_ORDERS = ['asc', 'desc'];
const VALID_INDICATOR_KINDS = ['raw', 'derived'];

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function assertScalar(val, name) {
  if (Array.isArray(val) || (val !== null && typeof val === 'object')) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be a single scalar value.`);
  }
  return typeof val === 'string' ? val.trim() : val;
}

function parseIntRange(raw, name, { min, max, fallback }) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return fallback;
  if (!/^-?\d+$/.test(String(val))) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be an integer between ${min} and ${max}.`);
  }
  const num = Number.parseInt(val, 10);
  if (num < min || num > max) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be between ${min} and ${max}.`);
  }
  return num;
}

function parseNumberRange(raw, name, { min = 0, max = Infinity } = {}) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return null;
  if (!/^-?\d+(\.\d+)?$/.test(String(val))) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be a valid finite number.`);
  }
  const num = Number.parseFloat(val);
  if (!Number.isFinite(num) || num < min || num > max) {
    const bound = Number.isFinite(max) ? `between ${min} and ${max}` : `>= ${min}`;
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be ${bound}.`);
  }
  return num;
}

function parseEnumParam(raw, name, allowed, errorCode, fallback = null) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return fallback;
  const low = String(val).toLowerCase();
  if (!allowed.includes(low)) {
    throw new ApiError(404, errorCode, `Unknown ${name} '${val}'. Valid values: ${allowed.join(', ')}.`);
  }
  return low;
}

function parseOrder(raw) {
  const val = assertScalar(raw, 'order');
  if (val === undefined || val === '') return 'asc';
  const low = String(val).toLowerCase();
  if (!VALID_ORDERS.includes(low)) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter 'order' must be 'asc' or 'desc'.`);
  }
  return low;
}

function projectStrata(record, tru) {
  if (tru === 'all') return record;
  return {
    ...record,
    strata: {
      [tru]: record.strata?.[tru] ?? null,
    },
  };
}

function extractSortValue(record, sortBy, activeStratum, codeKey) {
  switch (sortBy) {
    case 'code':
      return record[codeKey];
    case 'name':
      return record.name;
    case 'districts':
      return record.district_count ?? null;
    case 'population':
      return record.strata?.[activeStratum]?.population?.persons ?? null;
    case 'literacy_rate':
      return record.strata?.[activeStratum]?.derived?.effective_literacy_rate_pct ?? null;
    case 'sex_ratio':
      return record.strata?.[activeStratum]?.derived?.sex_ratio ?? null;
    default:
      return record[codeKey];
  }
}

function sortRecords(items, { sortBy, order, activeStratum, codeKey }) {
  const dir = order === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => {
    const va = extractSortValue(a, sortBy, activeStratum, codeKey);
    const vb = extractSortValue(b, sortBy, activeStratum, codeKey);

    if (va === null && vb === null) {
      return String(a[codeKey]).localeCompare(String(b[codeKey]));
    }
    if (va === null) return 1;
    if (vb === null) return -1;

    let cmp = 0;
    if (typeof va === 'number' && typeof vb === 'number') {
      cmp = (va - vb) * dir;
    } else {
      cmp = String(va).localeCompare(String(vb)) * dir;
    }
    if (cmp !== 0) return cmp;
    return String(a[codeKey]).localeCompare(String(b[codeKey]));
  });
}

export class CensusService {
  constructor(options = {}) {
    const dir = options.dataDir ?? defaultDataDir;
    this.meta = readJson(path.join(dir, 'meta.json'));
    this.india = readJson(path.join(dir, 'india.json'));
    this.states = readJson(path.join(dir, 'states.json'));
    this.districts = readJson(path.join(dir, 'districts.json'));
    this.indicators = readJson(path.join(dir, 'indicators.json'));
    this.sources = readJson(path.join(dir, 'sources.json'));

    this.stateByCode = new Map(this.states.map((s) => [s.state_code, s]));
    this.stateBySlug = new Map(this.states.map((s) => [s.slug.toLowerCase(), s]));
    this.stateByName = new Map(this.states.map((s) => [s.name.toLowerCase(), s]));

    this.districtByCode = new Map(this.districts.map((d) => [d.district_code, d]));
    this.districtBySlug = new Map(this.districts.map((d) => [d.slug.toLowerCase(), d]));

    this.indicatorGroupMap = new Map();
    for (const ind of this.indicators) {
      if (ind.group && !this.indicatorGroupMap.has(ind.group.toLowerCase())) {
        this.indicatorGroupMap.set(ind.group.toLowerCase(), ind.group);
      }
    }

    this.catalogIds = [...new Set(this.sources.map((s) => String(s.catalog_id)))];
  }

  coverage() {
    return { ...(this.meta.counts || {}) };
  }

  provenance() {
    return {
      ...this.meta,
      national: this.india,
    };
  }

  validStateSummary({ includeIndia = false } = {}) {
    const list = this.states.map((s) => `${s.state_code} (${s.slug})`);
    if (includeIndia) list.unshift('00 (india)');
    return list.join(', ');
  }

  resolveState(raw, paramName = 'state', { allowIndia = false } = {}) {
    const val = assertScalar(raw, paramName);
    if (val === undefined || val === '') return null;
    const str = String(val);
    const low = str.toLowerCase();

    if (allowIndia && (str === '0' || str === '00' || low === 'india')) {
      return { state_code: '00', slug: 'india', name: 'India' };
    }

    const padded = /^\d{1,2}$/.test(str) ? str.padStart(2, '0') : null;
    const found =
      (padded && this.stateByCode.get(padded)) ||
      this.stateBySlug.get(low) ||
      this.stateByName.get(low) ||
      null;

    if (!found) {
      throw new ApiError(
        404,
        'UNKNOWN_STATE',
        `Unknown state '${str}'. Valid states: ${this.validStateSummary({ includeIndia: allowIndia })}.`,
      );
    }
    return found;
  }

  queryDistricts(query = {}, forcedState = null) {
    const q = assertScalar(query.q, 'q') || '';
    const stateRecord = forcedState ?? this.resolveState(query.state, 'state');
    if (forcedState && query.state !== undefined) {
      const requested = this.resolveState(query.state, 'state');
      if (requested && requested.state_code !== forcedState.state_code) {
        throw new ApiError(
          400,
          'INVALID_PARAM',
          `Query parameter 'state=${requested.state_code}' conflicts with route state '${forcedState.state_code}'.`,
        );
      }
    }

    const tru = parseEnumParam(query.tru, 'tru', VALID_STRATA, 'UNKNOWN_STRATUM', 'all');
    const urbanization = parseEnumParam(
      query.urbanization,
      'urbanization',
      VALID_URBANIZATION,
      'UNKNOWN_URBANIZATION',
      null,
    );
    const minPop = parseNumberRange(query.min_pop, 'min_pop', { min: 0 });
    const maxPop = parseNumberRange(query.max_pop, 'max_pop', { min: 0 });
    const minLiteracy = parseNumberRange(query.min_literacy, 'min_literacy', { min: 0, max: 100 });
    const sortBy = parseEnumParam(query.sort_by, 'sort_by', VALID_DISTRICT_SORTS, 'UNKNOWN_SORT_FIELD', 'code');
    const order = parseOrder(query.order);
    const limit = parseIntRange(query.limit, 'limit', { min: 1, max: 640, fallback: 50 });
    const offset = parseIntRange(query.offset, 'offset', { min: 0, max: 10000, fallback: 0 });

    if (minPop !== null && maxPop !== null && minPop > maxPop) {
      throw new ApiError(400, 'INVALID_PARAM', "Parameter 'min_pop' must be less than or equal to 'max_pop'.");
    }

    const activeStratum = tru === 'all' ? 'total' : tru;
    const qLow = q.toLowerCase();

    const filtered = this.districts.filter((d) => {
      if (stateRecord && d.state_code !== stateRecord.state_code) return false;
      if (urbanization && d.urbanization_class !== urbanization) return false;

      const stratumMetrics = d.strata?.[activeStratum];
      const pop = stratumMetrics?.population?.persons ?? null;
      const lit = stratumMetrics?.derived?.effective_literacy_rate_pct ?? null;

      if (minPop !== null && (pop === null || pop < minPop)) return false;
      if (maxPop !== null && (pop === null || pop > maxPop)) return false;
      // Zero-denominator safety: null effective_literacy_rate_pct must never match min_literacy
      if (minLiteracy !== null && (lit === null || lit < minLiteracy)) return false;

      if (qLow) {
        const hay = `${d.district_code} ${d.mdds_district_code ?? ''} ${d.name} ${d.slug} ${d.state_code} ${d.state_name} ${d.state_slug}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });

    const sorted = sortRecords(filtered, {
      sortBy,
      order,
      activeStratum,
      codeKey: 'district_code',
    });

    const items = sorted.slice(offset, offset + limit).map((d) => projectStrata(d, tru));

    return {
      items,
      total_matched: sorted.length,
      filters: {
        ...(q ? { q } : {}),
        ...(stateRecord ? { state_code: stateRecord.state_code, state_name: stateRecord.name } : {}),
        tru,
        ...(urbanization ? { urbanization } : {}),
        ...(minPop !== null ? { min_pop: minPop } : {}),
        ...(maxPop !== null ? { max_pop: maxPop } : {}),
        ...(minLiteracy !== null ? { min_literacy: minLiteracy } : {}),
        sort_by: sortBy,
        order,
        limit,
        offset,
      },
    };
  }

  getDistrict(rawCode) {
    const val = assertScalar(rawCode, 'code');
    if (!val) {
      throw new ApiError(400, 'MISSING_PARAM', 'District code or slug is required.');
    }
    const str = String(val);
    const low = str.toLowerCase();
    const padded = /^\d{1,3}$/.test(str) ? str.padStart(3, '0') : null;

    const record =
      this.districtBySlug.get(low) ||
      this.districtByCode.get(str) ||
      (padded && this.districtByCode.get(padded)) ||
      null;

    if (!record) {
      throw new ApiError(
        404,
        'NOT_FOUND',
        `District '${str}' was not found in the Census 2011 dataset. Valid district codes span 001..640.`,
      );
    }
    return record;
  }

  queryStates(query = {}) {
    const q = assertScalar(query.q, 'q') || '';
    const tru = parseEnumParam(query.tru, 'tru', VALID_STRATA, 'UNKNOWN_STRATUM', 'all');
    const sortBy = parseEnumParam(query.sort_by, 'sort_by', VALID_STATE_SORTS, 'UNKNOWN_SORT_FIELD', 'code');
    const order = parseOrder(query.order);

    const activeStratum = tru === 'all' ? 'total' : tru;
    const qLow = q.toLowerCase();

    const filtered = qLow
      ? this.states.filter((s) => `${s.state_code} ${s.mdds_state_code ?? ''} ${s.name} ${s.slug}`.toLowerCase().includes(qLow))
      : this.states;

    const sorted = sortRecords(filtered, {
      sortBy,
      order,
      activeStratum,
      codeKey: 'state_code',
    });

    return {
      items: sorted.map((s) => projectStrata(s, tru)),
      filters: {
        ...(q ? { q } : {}),
        tru,
        sort_by: sortBy,
        order,
      },
    };
  }

  getState(rawCode) {
    const val = assertScalar(rawCode, 'code');
    if (!val) {
      throw new ApiError(400, 'MISSING_PARAM', 'State code or slug is required.');
    }
    return this.resolveState(val, 'code');
  }

  getStateDistricts(rawStateCode, query = {}) {
    const stateRecord = this.getState(rawStateCode);
    return this.queryDistricts(query, stateRecord);
  }

  queryIndicators(query = {}) {
    const kind = parseEnumParam(query.kind, 'kind', VALID_INDICATOR_KINDS, 'UNKNOWN_INDICATOR_KIND', null);
    const groupRaw = assertScalar(query.group, 'group') || '';
    const q = assertScalar(query.q, 'q') || '';

    let canonicalGroup = null;
    if (groupRaw) {
      canonicalGroup = this.indicatorGroupMap.get(groupRaw.toLowerCase()) || null;
      if (!canonicalGroup) {
        const valid = [...this.indicatorGroupMap.values()].join(', ');
        throw new ApiError(404, 'UNKNOWN_INDICATOR_GROUP', `Unknown indicator group '${groupRaw}'. Valid groups: ${valid}.`);
      }
    }

    const qLow = q.toLowerCase();
    const items = this.indicators.filter((ind) => {
      if (kind && ind.kind !== kind) return false;
      if (canonicalGroup && ind.group !== canonicalGroup) return false;
      if (qLow) {
        const cols = Array.isArray(ind.pca_column_names) ? ind.pca_column_names.join(' ') : String(ind.pca_column_names || '');
        const hay = `${ind.id} ${ind.path} ${ind.group} ${ind.label} ${cols} ${ind.formula || ''}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });

    return {
      items,
      filters: {
        ...(kind ? { kind } : {}),
        ...(canonicalGroup ? { group: canonicalGroup } : {}),
        ...(q ? { q } : {}),
      },
    };
  }

  getSources(query = {}) {
    const stateRecord = this.resolveState(query.state_code, 'state_code', { allowIndia: true });
    const catalogRaw = assertScalar(query.catalog_id, 'catalog_id') || '';

    if (catalogRaw && !this.catalogIds.includes(String(catalogRaw))) {
      throw new ApiError(
        404,
        'UNKNOWN_CATALOG',
        `Unknown GODL catalog_id '${catalogRaw}'. Valid catalog_ids: ${this.catalogIds.join(', ')}.`,
      );
    }

    const items = this.sources.filter((s) => {
      if (stateRecord && s.state_code !== stateRecord.state_code) return false;
      if (catalogRaw && String(s.catalog_id) !== String(catalogRaw)) return false;
      return true;
    });

    return {
      items,
      filters: {
        ...(stateRecord ? { state_code: stateRecord.state_code } : {}),
        ...(catalogRaw ? { catalog_id: String(catalogRaw) } : {}),
      },
    };
  }
}
