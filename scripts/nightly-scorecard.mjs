import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { interactionProblems, interactionSummary } from './interaction-evidence.mjs';
import { featureCoverage, featureCoverageMarkdown } from './e2e-feature-coverage.mjs';
import { crossNight, EARLIER_NIGHTS, nightIndex, resultPart } from './nightly-history.mjs';
import { checkExecution, checkRepeats, executionMarkdown } from './test-infra/integrity.mjs';

export const METRICS_SCHEMA = 1;
export const GREEN_RATE_TARGET = 0.8;
export const REPEAT_JOB = 'Repeat cases three times';
export const PERF_JOB = 'Performance';
export const FINDER_JOBS = ['Engine random sequences', REPEAT_JOB, PERF_JOB];

const KINDS = ['count', 'ratio', 'wallclock'];
const METRIC_NAME = /^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*$/;
const PLATFORMS = { linux: 'Linux', win32: 'Windows', darwin: 'macOS' };
const DOCUMENT_PLATFORMS = new Set([...Object.keys(PLATFORMS), 'all']);
const FAILED = new Set(['failed', 'timedOut', 'interrupted']);
const MARK_KINDS = ['new', 'persistent', 'flaky', 'gap', 'unknown', 'untracked'];

function metric(name, value, unit, kind, labels = {}, baseline = null) {
  return { name, value, unit, kind, baseline, labels };
}

function isFinder(name) {
  return FINDER_JOBS.some(prefix => name.startsWith(prefix));
}

export function greenNight(record) {
  if (record.execution?.complete === false || Object.values(record.execution?.groups ?? {}).some(group => group.failed > 0)) return false;
  return record.jobs.every(job => isFinder(job.name) || job.conclusion === 'success' || job.conclusion === 'skipped');
}

function isMetric(entry) {
  return (
    typeof entry?.name === 'string' &&
    METRIC_NAME.test(entry.name) &&
    typeof entry.value === 'number' &&
    Number.isFinite(entry.value) &&
    typeof entry.unit === 'string' &&
    entry.unit !== '' &&
    KINDS.includes(entry.kind) &&
    (entry.baseline === null || (typeof entry.baseline === 'number' && Number.isFinite(entry.baseline))) &&
    typeof entry.labels === 'object' &&
    entry.labels !== null &&
    Object.values(entry.labels).every(value => typeof value === 'string')
  );
}

export function readMetricDocuments(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { recursive: true, withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return { documents: [], problems: [] };
    throw error;
  }
  const documents = [];
  const problems = [];
  for (const entry of entries.filter(item => item.isFile() && item.name.endsWith('.json')).toSorted((a, b) => join(a.parentPath, a.name).localeCompare(join(b.parentPath, b.name)))) {
    const path = join(entry.parentPath, entry.name);
    const name = relative(dir, path);
    try {
      const document = JSON.parse(readFileSync(path, 'utf8'));
      if (document?.schema !== METRICS_SCHEMA || typeof document.source !== 'string' || typeof document.commit !== 'string' || !DOCUMENT_PLATFORMS.has(document.platform) || !Array.isArray(document.metrics)) throw new Error(`Σ╕ìµÿ» schema ${METRICS_SCHEMA} τÜäµîçµáçµûçΣ╗╢`);
      const broken = document.metrics.filter(entry => !isMetric(entry));
      if (broken.length > 0) throw new Error(`${broken.length} µ¥íµîçµáçτÜäσ¡ùµ«╡Σ╕ìσ»╣∩╝îΣ╛ïσªé ${JSON.stringify(broken[0]).slice(0, 120)}`);
      documents.push(document);
    } catch (error) {
      problems.push(`${name}∩╝Ü${error.message}`);
    }
  }
  return { documents, problems };
}

function caseResults(results, part) {
  return results.filter(result => Array.isArray(result.cases) && (part === undefined || resultPart(result) === part));
}

function caseOutcomes(results) {
  const outcomes = new Map();
  for (const result of results) {
    for (const entry of result.cases) {
      if (entry.status === 'skipped') continue;
      const key = [result.platform, entry.projectName, entry.file, entry.title].join('\u0000');
      const failed = FAILED.has(entry.status);
      outcomes.set(key, { platform: result.platform, failed: (outcomes.get(key)?.failed ?? false) || failed });
    }
  }
  return outcomes;
}

function platformCases(results) {
  const platforms = new Map();
  for (const { platform, failed } of caseOutcomes(results).values()) {
    const counts = platforms.get(platform) ?? { ran: 0, failed: 0 };
    platforms.set(platform, { ran: counts.ran + 1, failed: counts.failed + (failed ? 1 : 0) });
  }
  return [...platforms].toSorted(([left], [right]) => left.localeCompare(right));
}

function unstableCases(nights) {
  const seen = new Map();
  for (const night of nights) {
    if (night.execution?.complete === false) continue;
    for (const [key, { failed }] of caseOutcomes(caseResults(night.results, 'e2e'))) {
      const states = seen.get(key) ?? new Set();
      states.add(failed);
      seen.set(key, states);
    }
  }
  return { ran: seen.size, unstable: [...seen.values()].filter(states => states.size === 2).length };
}

function redStreak(nights) {
  const end = nights.findIndex(night => night.missing === true || greenNight(night));
  return end === -1 ? nights.length : end;
}

export function failureMarks(record, history) {
  const indexes = history.slice(0, EARLIER_NIGHTS).map(nightIndex);
  return record.results.flatMap(result =>
    (result.failures ?? []).map(failure => {
      const mark = crossNight(indexes, result, failure);
      return mark === undefined ? { kind: 'untracked' } : mark;
    }),
  );
}

function caseMetrics(record) {
  return caseResults(record.results).flatMap(result =>
    result.cases.flatMap(entry =>
      (entry.metrics ?? []).map(item => ({
        ...item,
        labels: { ...item.labels, platform: result.platform, project: entry.projectName, file: entry.file, title: entry.title, repeat: String(entry.repeat ?? 0), part: resultPart(result) },
      })),
    ),
  );
}

function unitMetrics(record) {
  const platforms = new Map();
  for (const result of record.results.filter(item => resultPart(item) === 'unit' && Array.isArray(item.files))) {
    const counts = platforms.get(result.platform) ?? { files: 0, tests: 0, failed: 0 };
    for (const file of result.files) {
      counts.files += 1;
      counts.tests += file.passed + file.failed;
      counts.failed += file.failed;
    }
    platforms.set(result.platform, counts);
  }
  return [...platforms].flatMap(([platform, counts]) => [
    metric('unit.files.ran', counts.files, 'files', 'count', { platform }),
    metric('unit.tests.ran', counts.tests, 'tests', 'count', { platform }),
    metric('unit.tests.failed', counts.failed, 'tests', 'count', { platform }),
  ]);
}

function missingServices(record) {
  const owners = new Map();
  const totals = new Map();
  for (const result of record.results) {
    if (resultPart(result) !== 'unit') continue;
    for (const { project, file, missingServices } of result.files ?? []) {
      if (!Array.isArray(missingServices)) continue;
      for (const key of missingServices) {
        if (!owners.has(key)) owners.set(key, new Set());
        owners.get(key).add(`${project}/${file}`.replaceAll(/[`|<>\r\n]/g, ' '));
      }
    }
    for (const [pair, count] of Object.entries(result.missingServices ?? {})) {
      if (!/^[\w.-]+ ΓåÆ [\w.-]+$/.test(pair) || !Number.isSafeInteger(count) || count <= 0) continue;
      totals.set(pair, (totals.get(pair) ?? 0) + count);
    }
  }
  return [...totals].toSorted((a, b) => b[1] - a[1]).map(([pair, count]) => [pair, count, [...(owners.get(pair) ?? [])].toSorted((a, b) => a.localeCompare(b))]);
}

function percent(value) {
  if (value < 1 && (value * 100).toFixed(1) === '100.0') return '<100%';
  return `${(value * 100).toFixed(1).replace(/\.0$/, '')}%`;
}

function controlSummary(documents, commit, failures) {
  const matches = documents.filter(doc => doc.source === 'unit-coverage-control' && doc.commit === commit && doc.platform === 'linux');
  if (matches.length !== 1) return 'σÉîµ£║σ»╣τàºτ╝║σñ▒µêûµùáµ│òµá╕σ»╣';
  const values = ['passed', 'failed', 'unknown', 'success'].map(key => {
    const items = matches[0].metrics.filter(item => item.name === `unit.coverage.control_${key}`);
    return items.length === 1 ? items[0].value : undefined;
  });
  const [passed, failed, unknown, success] = values;
  if (!values.every(n => Number.isSafeInteger(n) && n >= 0) || passed + failed + unknown !== failures
    || ![0, 1].includes(success) || (success && failed)) return 'σÉîµ£║σ»╣τàºΦ«íµò░Σ╕ìΣ╕ÇΦç┤';
  const warning = success ? '' : '∩╝îσ»╣τàºσæ╜Σ╗ñµ£¬ΘÇÜΦ┐ç';
  return `σÉîµ£║µ£¬µÅÆµí⌐σ»╣τàºΣ╕¡ ${passed} µ¥íΘÇÜΦ┐ç∩╝î${failed} µ¥íΣ╗ìσñ▒Φ┤Ñ∩╝î${unknown} µ¥íΦ»üµì«Σ╕ìΦ╢│${warning}`;
}

function evidenceLines(execution, repeat, interrupted, brokenJobs) {
  if (!execution) return [];
  const { scenario, 'self-test': self, 'driver-test': driver } = execution.groups;
  const status = (failed, ran, expected) => {
    if (failed) return `ΘªûΦ╖æσñ▒Φ┤Ñ ${failed} µ¥í`;
    return execution.complete && ran && ran === expected ? `${ran} µ¥íΘÇÜΦ┐ç` : `σ╖▓µá╕σ»╣ ${ran} µ¥í∩╝îΦ»üµì«Σ╕ìΦ╢│`;
  };
  const lines = [
    `Σ║ºσôüσ£║µÖ»∩╝Ü${status(scenario.failed, scenario.ran, scenario.expected)}`,
    `Θ⌐▒σè¿µúÇµƒÑ∩╝Ü${status(self.failed + driver.failed, self.ran + driver.ran, self.expected + driver.expected)}`,
    `µëºΦíîσ«îµò┤µÇº∩╝Üσ╕╕Φºä${execution.complete ? 'Θ╜Éσà¿' : 'Σ╕ìσ«îµò┤'}${repeat ? repeat.problems.length ? 'πÇüΘó¥σñûΘçìσñìΣ╕ìσ«îµò┤' : 'πÇüΘó¥σñûΘçìσñìΘ╜Éσà¿' : ''}`,
  ];
  const finders = brokenJobs.filter(job => isFinder(job.name));
  if (finders.length) lines.push(`µÄóτ┤óπÇüΘçìσñìµêûµÇºΦâ╜σ╝éσ╕╕ ${finders.length} Σ╕¬Σ╜£Σ╕Ü`);
  if (interrupted?.length) lines.push(`Σ╕¡µû¡ ${interrupted.length} τëç∩╝î${interrupted.filter(s => s.source).length} τëçµ£ëσÅ»µá╕σ»╣τÜäΦ┐¢σ║ª∩╝îµ£¬ΦíÑσàÑΘÇÜΦ┐çτÄç`);
  return lines;
}

function headline({ evidence, nights, green, streak, cases, unstable, problems, execution, coverageFailures, control, missingHistory }) {
  const parts = [`${execution ? 'σ╕╕ΦºäσÑùΣ╗╢' : ''}Φ┐æ ${nights} µÖÜσà¿τ╗┐ ${green} µÖÜ∩╝êτ¢«µáç ${percent(GREEN_RATE_TARGET)}∩╝ë`];
  if (streak > 0) parts.push(`σ╖▓Φ┐₧τ║ó ${streak} µÖÜ`);
  parts.push(...evidence);
  if (execution?.complete === false) parts.push('σ╕╕Φºä E2E τ╗ôµ₧£Σ╕ìσ«îµò┤∩╝îµÜéσü£Φ«íτ«ùσ╜ôµÖÜΘÇÜΦ┐çτÄç');
  else if (cases.length > 0) parts.push(`Σ╗èµÖÜ E2E τö¿Σ╛ïΘÇÜΦ┐çτÄç ${cases.map(([platform, counts]) => {
    const passed = counts.ran - counts.failed;
    return `${PLATFORMS[platform] ?? platform} ${percent(passed / counts.ran)}${execution ? `∩╝ê${passed}/${counts.ran}∩╝ë` : ''}`;
  }).join('πÇü')}`);
  parts.push(`Φ┐æ ${nights} µÖÜµù╢τ║óµù╢τ╗┐τÜäτö¿Σ╛ï ${unstable} µ¥í`);
  if (coverageFailures) parts.push(`µÅÆµí⌐σìòµ╡ï ${coverageFailures} µ¥íσñ▒Φ┤Ñ∩╝î${control}`);
  if (missingHistory) parts.push(`${missingHistory} µ¼íσÄåσÅ▓Φ«░σ╜òτ╝║σñ▒`);
  if (problems > 0) parts.push(`µ£ë ${problems} Θí╣µò░µì«µ▓íΦ»╗σà¿∩╝îΦºüΦ┐ÉΦíîΘí╡µæÿΦªü`);
  return `Φ«░σêåσìí∩╝Ü${parts.join('∩╝¢')}`;
}

export function scorecard({ record: original, history, metricDocuments = [], problems: readProblems = [], featureMap, catalog }) {
  const mismatch = featureMap?.commit !== undefined && featureMap.commit !== original.run.sha;
  const map = mismatch ? undefined : featureMap;
  const execution = catalog || featureMap ? checkExecution(original, catalog, map?.scenarios) : original.execution;
  const record = { ...original, execution };
  const nights = [record, ...history.slice(0, EARLIER_NIGHTS)];
  const problems = [...readProblems, ...(execution?.problems ?? []), ...(map?.problems ?? []).map(problem => `σèƒΦâ╜σ£░σ¢╛∩╝Ü${problem}`)];
  problems.push(...interactionProblems(record, metricDocuments));
  if (mismatch) problems.push('σèƒΦâ╜σ£░σ¢╛Σ╕ÄΦ┐ÉΦíîτÜäµÅÉΣ║ñΣ╕ìΣ╕ÇΦç┤∩╝îµ£¬Φ«íτ«ùµùàτ¿ïΦªåτ¢û');
  const runCatalog = catalog?.commit === record.run.sha ? catalog : undefined;
  if (featureMap !== undefined && runCatalog === undefined) problems.push('τö¿Σ╛ïτ¢«σ╜òτ╝║σñ▒πÇüµùáµ│òΦ»╗σÅûµêûΣ╕ìσ▒₧Σ║ÄΦ┐Öµ¼íΦ┐ÉΦíîτÜäµÅÉΣ║ñ∩╝îµùàτ¿ïΦªåτ¢ûσ╛àµá╕σ«₧');
  const repeatExecution = runCatalog?.repeat ? checkRepeats(record, runCatalog) : undefined;
  if (repeatExecution) problems.push(...repeatExecution.problems);
  if ((catalog?.reports && execution?.complete === false) || repeatExecution?.problems.length) {
    record.results = original.results.filter(result => {
      if (!Array.isArray(result.cases)) return true;
      const part = resultPart(result);
      if (part === 'repeat') return !repeatExecution?.problems.length;
      return part !== 'e2e' || execution?.complete !== false;
    });
  }
  const incomplete = runCatalog?.reports && !execution?.complete;
  const coverage = !map?.journeys ? undefined : featureCoverage({
    map,
    catalog: incomplete ? undefined : runCatalog,
    incompleteRun: incomplete
      ? { catalog: runCatalog, night: { ...original, results: caseResults(original.results, 'e2e') } }
      : undefined,
    nights: nights.map(night => (night.missing === true ? night : { ...night, results: caseResults(night.results, 'e2e') })),
  });
  const unregistered = missingServices(record);
  const known = nights.filter(night => night.missing !== true);
  const green = known.filter(greenNight).length;
  const streak = redStreak(nights);
  const cases = platformCases(caseResults(record.results, 'e2e'));
  const repeats = platformCases(caseResults(record.results, 'repeat'));
  const window = unstableCases(known);
  const marks = failureMarks(record, history);
  const ranJobs = record.jobs.filter(job => job.conclusion !== 'skipped');
  const brokenJobs = ranJobs.filter(job => job.conclusion !== 'success');
  const metrics = [
    metric('nightly.jobs.ran', ranJobs.length, 'jobs', 'count'),
    metric('nightly.jobs.failed', brokenJobs.filter(job => !isFinder(job.name)).length, 'jobs', 'count', { group: 'suite' }),
    metric('nightly.jobs.failed', brokenJobs.filter(job => isFinder(job.name)).length, 'jobs', 'count', { group: 'finder' }),
    metric('nightly.green', greenNight(record) ? 1 : 0, 'nights', 'count'),
    metric('nightly.green_nights', green, 'nights', 'count', { nights: String(known.length) }),
    metric('nightly.green_rate', green / known.length, 'ratio', 'ratio', { nights: String(known.length), target: String(GREEN_RATE_TARGET) }),
    metric('nightly.red_streak', streak, 'nights', 'count'),
    ...cases.flatMap(([platform, counts]) => [
      metric('e2e.cases.ran', counts.ran, 'cases', 'count', { platform }),
      metric('e2e.cases.failed', counts.failed, 'cases', 'count', { platform }),
      ...(execution?.complete === false ? [] : [metric('e2e.cases.pass_rate', (counts.ran - counts.failed) / counts.ran, 'ratio', 'ratio', { platform })]),
    ]),
    ...repeats.flatMap(([platform, counts]) => [
      metric('e2e.repeat.cases.ran', counts.ran, 'cases', 'count', { platform }),
      metric('e2e.repeat.cases.failed', counts.failed, 'cases', 'count', { platform }),
    ]),
    metric('e2e.cases.unstable', window.unstable, 'cases', 'count', { nights: String(known.length) }),
    metric('e2e.cases.unstable_rate', window.ran === 0 ? 0 : window.unstable / window.ran, 'ratio', 'ratio', { nights: String(known.length) }),
    ...MARK_KINDS.map(kind => metric('nightly.failures', marks.filter(mark => mark.kind === kind).length, 'failures', 'count', { mark: kind })),
    ...unitMetrics(record),
    ...caseMetrics(record),
    ...(coverage?.metrics ?? []),
    ...metricDocuments.flatMap(document => document.metrics.map(item => ({ ...item, labels: { platform: document.platform, ...item.labels, source: document.source } }))),
  ];
  const evidence = evidenceLines(execution, repeatExecution, record.interruptedShards, brokenJobs);
  const coverageFailures = metrics.find(item => item.name === 'unit.coverage.tests_failed')?.value;
  return {
    schema: METRICS_SCHEMA,
    source: 'nightly-scorecard',
    commit: record.run.sha,
    platform: 'all',
    run: { id: record.run.id, url: record.run.url, createdAt: record.run.createdAt },
    nights: nights.map(night => ({ id: night.run.id, sha: night.run.sha, createdAt: night.run.createdAt, green: night.missing === true ? null : greenNight(night) })),
    headline: headline({
      evidence, nights: known.length, green, streak, cases, unstable: window.unstable, execution,
      problems: problems.filter(problem => !/^σëì \d+ µ¼íσ«Üµù╢Φ┐ÉΦíîΘçîµ£ë \d+ µ¼íτÜäΦ«░σ╜òµ▓íΦ»╗σê░/.test(problem)).length,
      missingHistory: nights.length - known.length,
      coverageFailures,
      control: coverageFailures ? controlSummary(metricDocuments, record.run.sha, coverageFailures) : undefined,
    }),
    ...(execution && { execution }),
    ...(record.interruptedShards?.length && { interruptedShards: record.interruptedShards }),
    ...(repeatExecution && { repeatExecution }),
    ...(unregistered.length && { missingServices: unregistered }),
    problems,
    metrics,
    ...(coverage === undefined ? {} : { featureCoverage: coverage }),
  };
}

const COVERAGE_METRICS = new Set(['features.count', 'features.tested_rate', 'features.e2e_rate', 'e2e.journeys.cells', 'e2e.journeys.coverage']);
const NIGHT_STATES = { true: 'τ╗┐', false: 'τ║ó', null: 'µ▓íµ£ëΦ«░σ╜ò' };

function value(entry) {
  if (entry.kind === 'ratio' && entry.unit === 'ratio') return percent(entry.value);
  return `${Number.isInteger(entry.value) ? entry.value : entry.value.toFixed(2)} ${entry.unit}`;
}

function labelText(labels) {
  const text = Object.entries(labels)
    .map(([key, entry]) => `${key}=${entry}`)
    .join(', ');
  return text === '' ? 'ΓÇö' : text.replaceAll('|', String.raw`\|`);
}

export function scorecardMarkdown(card) {
  const headlineNames = new Set(['nightly.jobs.ran', 'nightly.jobs.failed', 'nightly.green', 'nightly.green_nights', 'nightly.green_rate', 'nightly.red_streak', 'e2e.cases.ran', 'e2e.cases.failed', 'e2e.cases.pass_rate', 'e2e.repeat.cases.ran', 'e2e.repeat.cases.failed', 'e2e.cases.unstable', 'e2e.cases.unstable_rate', 'nightly.failures', 'unit.files.ran', 'unit.tests.ran', 'unit.tests.failed', 'unit.coverage.tests_ran', 'unit.coverage.tests_failed']);
  const versions = card.metrics.filter(item => item.name === 'artifacts.checks.ran' && item.labels.artifact === 'desktop');
  const own = card.metrics.filter(entry => headlineNames.has(entry.name));
  const others = card.metrics.filter(entry => !entry.name.startsWith('interaction.') && !headlineNames.has(entry.name) && !COVERAGE_METRICS.has(entry.name));
  const counts = new Map();
  for (const entry of others) counts.set(`${entry.labels.source ?? 'e2e'} ┬╖ ${entry.name}`, (counts.get(`${entry.labels.source ?? 'e2e'} ┬╖ ${entry.name}`) ?? 0) + 1);
  const lines = [
    '## µ»ÅµÖÜΦ«░σêåσìí',
    '',
    card.headline,
    '',
    ...(card.execution ? ['σ╕╕ΦºäσÑùΣ╗╢τÜäσà¿τ╗┐τ╗ƒΦ«íµ▓┐τö¿σÄƒσÅúσ╛äπÇéσ╝òµôÄΘÜÅµ£║µÄóτ┤óπÇüΘó¥σñûΘçìσñìΣ╕ÄµÇºΦâ╜µúÇµƒÑσìòτï¼µèÑσæèπÇéΣ║ºσôüσ£║µÖ»σñ▒Φ┤ÑΣ╗ìΘ£Çσî║σêåΣ║ºσôüπÇüΘ⌐▒σè¿σÆîτÄ»σóâσÄƒσ¢áπÇé', ''] : []),
    ...executionMarkdown(card.execution),
    ...(card.interruptedShards?.length ? [
      '### Σ╕¡µû¡σêåτëçτÜäµùÑσ┐ùµùüΦ»ü', '',
      'σÅ¬Φ«íτ¢«σ╜òσÅèµ£¼µ¼íσ░¥Φ»òΦâ╜µá╕σ«₧τÜäΦ┐¢σ║ª∩╝îΣ╕ìµ¢┐Σ╗úσ«îµò┤µèÑσæèπÇéµ£¬τí«Φ«ñσîàµï¼Σ╕¡µû¡πÇüµäÅσñûΦ╖│Φ┐çσÆîµ£¬µö╢σê░τ╗êµÇüτÜäτö¿Σ╛ïπÇé', '',
      ...card.interruptedShards.map(item => `- ${item.job} ┬╖ ${item.source
        ? `ΘÇéτö¿ ${item.applicable}∩╝îΘÇÜΦ┐ç ${item.passed}∩╝îσñ▒Φ┤Ñ ${item.failed}∩╝îµ£¬τí«Φ«ñ ${item.unconfirmed}∩╝êσ╖▓σÉ»σè¿µ£¬σ«îµêÉ ${item.unfinished}∩╝îµäÅσñûΦ╖│Φ┐ç ${item.skipped}∩╝îµùáσÉ»σè¿Φ»üµì« ${item.noStartEvidence}∩╝ë`
        : 'µ£¬σÅûσ╛ùσÅ»Σ┐íΦ┐¢σ║ª'}`), '',
    ] : []),
    ...(card.repeatExecution ? [
      `Θó¥σñûΘçìσñìµëºΦíî ${card.repeatExecution.ran}/${card.repeatExecution.expected} µ¼í∩╝î${card.repeatExecution.problems.length ? 'Φ»üµì«Σ╕ìΦ╢│' : 'Φ«░σ╜òΘ╜Éσà¿'}πÇé`, '',
    ] : []),
    ...(versions.length ? [
      '### Desktop σ«ëΦúàΘ¬îΦ»üτëêµ£¼', '',
      ...versions.map(({ labels }) => `- ${labels.platform} ┬╖ ${labels.version ?? 'τëêµ£¼µ£¬τƒÑ'}`),
      ...(new Set(versions.map(item => item.labels.version)).size > 1 ? ['σÉäτ│╗τ╗ƒσ«ëΦúàτÜä canary τëêµ£¼Σ╕ìσÉî∩╝îΦ»╖µîëσ╣│σÅ░µá╕σ»╣τ╗ôµ₧£πÇé'] : []), '',
    ] : []),
    ...(card.missingServices?.length ? [
      '### σ╕╕Φºäσìòµ╡ïτÜäµ£¬µ│¿σåîΣ╛¥Φ╡û', '',
      'µîëµ╢êΦ┤╣ΦÇàσÆîΣ╛¥Φ╡ûµ▒çµÇ╗σÉäτ│╗τ╗ƒτÜäµùÑσ┐ùΦíî∩╝îΣ┐¥τòÖσÄƒµùÑσ┐ùπÇéσÅ»ΘÇëΣ╛¥Φ╡ûΣ╣ƒΣ╝ÜΦºªσÅæ∩╝îµ¼íµò░Σ╕ìΦ«íΣ╕║τö¿Σ╛ïσñ▒Φ┤ÑπÇé', '',
      '| µ╢êΦ┤╣ΦÇà ΓåÆ Σ╛¥Φ╡û | Φíîµò░ | µ╢ëσÅèτÜäµ╡ïΦ»òµûçΣ╗╢ |', '|---|---:|---|',
      ...card.missingServices.map(([pair, count, files = []]) => `| ${pair} | ${count} | ${files.join('πÇü') || 'µ£¬σ«ÜΣ╜ì'} |`), '',
    ] : []),
    ...interactionSummary(card.metrics, card.problems),
    `σëìσçáµÖÜ∩╝Ü${card.nights.map(night => `${night.createdAt.slice(0, 10)} ${NIGHT_STATES[String(night.green)]}`).join('∩╝î')}`,
    '',
    '| µîçµáç | τ╗┤σ║ª | σÇ╝ |',
    '|---|---|---|',
    ...own.map(entry => `| \`${entry.name}\` | ${labelText(entry.labels)} | ${value(entry)} |`),
  ];
  if (counts.size > 0) {
    lines.push('', 'σà╢Σ╗ûΣ╕ôΘóÿσÆîΣ╜£Σ╕ÜΣ║ñµ¥ÑτÜäµîçµáç∩╝êσ«îµò┤τÜäσ£¿ artifact `nightly-scorecard` τÜä `scorecard.json` Θçî∩╝ë∩╝Ü', '', ...[...counts].map(([name, count]) => `- ${name}∩╝Ü${count} µ¥í`));
  }
  if (card.problems.length > 0) lines.push('', 'µ▓íΦ»╗σà¿τÜäµò░µì«∩╝Ü', '', ...card.problems.map(problem => `- ${problem}`));
  return `${lines.join('\n')}\n${card.featureCoverage === undefined ? '' : `\n${featureCoverageMarkdown(card.featureCoverage)}`}`;
}
