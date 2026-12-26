import { createHmac } from 'node:crypto';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { partialEvidence } from './test-infra/shard-progress.mjs';
import { journeyCatalog, previousCatalog, withHistoricalCatalog } from './test-infra/journey-history.mjs';
import { readCaseCatalog } from './e2e-catalog.mjs';
import { COVERAGE_NIGHTS, loadRunMap } from './e2e-feature-coverage.mjs';
import { commitsBetween, recentRuns } from './main-history.mjs';
import { crossNight, downloadHistory, EARLIER_NIGHTS, ghDownload, markText, MOST_NIGHTS, nightIndex, nightRecord, resultPart, validCase } from './nightly-history.mjs';
import { PERF_JOB, readMetricDocuments, REPEAT_JOB, scorecard, scorecardMarkdown } from './nightly-scorecard.mjs';

const MOST_CASES = 15;
const MOST_COMMITS = 20;
const LONGEST_NOTE = 120;
const BEIJING_OFFSET = 8 * 60 * 60 * 1000;
const TRIAGE_NAME = /^[\p{L}\p{N}_.-]+$/u;

const PLATFORMS = { linux: 'Linux', win32: 'Windows', darwin: 'macOS' };
const ARTIFACT_NODES = new Map([['e2e-results-artifacts-linux-node-lts', 'µ£Çµû░ LTS Node']]);

const EVENTS = { schedule: 'σ«Üµù╢Φ┐ÉΦíî', workflow_dispatch: 'µëïσè¿Φ┐ÉΦíî', push: 'σÉêσ╣╢σÉÄΦ┐ÉΦíî', pull_request: 'PR Σ╕èΦ┐ÉΦíî' };
const REHEARSAL = 'πÇÉµ╡ïΦ»òπÇæ';
const RUN_ID = /^\d+$/;

const CONCLUSIONS = { failure: 'σñ▒Φ┤Ñ', cancelled: 'Φó½σÅûµ╢ê', timed_out: 'Φ╢àµù╢', action_required: 'τ¡ëΣ║║µë╣σçå', neutral: 'τ╗ôµ₧£Σ╕ìµÿÄ' };

export const CASE_STATUSES = { failed: '', timedOut: ' (timed out)', interrupted: ' (interrupted)' };

const VERDICTS = ['µ»Åµ¼íΘâ╜σñìτÄ░', 'µù╢µ£ëµù╢µùá', 'σñìΦ╖æΘâ╜ΘÇÜΦ┐ç', 'µ▓íµ£ëσñìΦ╖æ'];
export const UNIT_JOBS = ['Windows unit tests', 'macOS unit tests', 'Linux unit tests on the latest LTS Node'];
export const COVERAGE_JOB = 'Unit test coverage';
export const ARTIFACT_JOB = 'Release artifacts';
const PARTS = [
  { key: 'e2e', title: 'E2E', fullResults: 'Φ┐ÉΦíîΘí╡τÜäµæÿΦªüΘçî', candidates: true },
  { key: 'repeat', title: 'µ»Åµ¥íτö¿Σ╛ïΘçìσñìΦ╖æΣ╕ëΘüì∩╝êµë╛τ½₧µÇü∩╝îµ»ÅµÖÜΦ╜«σê░Σ╕âσêåΣ╣ïΣ╕ÇτÜäσ£║µÖ»µûçΣ╗╢∩╝ë', fullResults: 'Φ┐ÉΦíîΘí╡τÜäµæÿΦªüΘçî', candidates: false },
  { key: 'unit', title: 'σìòσàâµ╡ïΦ»ò', fullResults: 'σÉäτëçΣ╜£Σ╕ÜτÜäµùÑσ┐ùΘçî', candidates: true },
  { key: 'artifacts', title: 'σÅæσ╕âΣ║ºτë⌐', fullResults: 'σÉäΣ╜£Σ╕ÜτÜäµùÑσ┐ùΘçî', candidates: true },
  { key: 'perf', title: 'µÇºΦâ╜∩╝êσÆîΣ╕èΣ╕ÇΣ╕¬σÅæσ╕âτëêµ»öπÇüΘò┐Σ╝ÜΦ»¥∩╝ë', fullResults: 'Σ╜£Σ╕ÜτÜäµùÑσ┐ùΘçî', candidates: true },
];
const MARK_ORDER = ['new', 'persistent', 'flaky', 'gap', 'unknown'];
const MARK_NAMES = { new: 'µû░σç║τÄ░', persistent: 'Φ┐₧τ║ó', flaky: 'σü╢σÅæ', gap: 'Σ╕¡Θù┤τ╝║Φ«░σ╜ò', unknown: 'Σ╣ïσëìσçáµÖÜµ▓íµ£ëΦ«░σ╜ò' };
const PULL_REQUEST = /^(.*?)\s*\(#(\d+)\)$/;

function settled(conclusion) {
  return conclusion === 'success' || conclusion === 'skipped';
}

function brokenStep(job) {
  return (job.steps ?? []).find(step => step.conclusion !== null && !settled(step.conclusion))?.name;
}

export function jobReport(jobs) {
  const finished = jobs.filter(job => job.status === 'completed');
  const broken = finished.filter(job => !settled(job.conclusion)).map(job => ({ name: job.name, conclusion: job.conclusion, step: brokenStep(job) }));
  return { broken, skipped: finished.filter(job => job.conclusion === 'skipped').length };
}

export function readResults(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { recursive: true, withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  return entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
    .map(entry => join(entry.parentPath, entry.name))
    .toSorted()
    .map(path => resultsIn(path, relative(dir, path)));
}

function resultsIn(path, name) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return { unreadable: `${name}∩╝Ü${error.message}` };
  }
  const shaped = typeof parsed?.platform === 'string' && Array.isArray(parsed.errors) && Array.isArray(parsed.failures) && (parsed.shard === null || typeof parsed.shard?.total === 'number');
  if (!shaped || (parsed.cases !== undefined && (!Array.isArray(parsed.cases) || !parsed.cases.every(validCase)))
      || parsed.failures.some(failure => typeof failure?.title !== 'string')) return { unreadable: `${name}∩╝ÜΣ╕ìµÿ» run-summary σåÖσç║τÜäτ╗ôµ₧£µá╝σ╝Å` };
  const [folder, ...inside] = name.split(/[\\/]/);
  return inside.length === 0 ? parsed : { ...parsed, source: folder };
}

function placeOf(result, label) {
  const shard = result.shard === null ? '' : `∩╝êτ¼¼ ${result.shard.current}/${result.shard.total} τëç∩╝ë`;
  const platform = PLATFORMS[result.platform] ?? result.platform;
  const node = ARTIFACT_NODES.get(result.source);
  return `${node === undefined ? `${platform} ` : `${platform}∩╝ê${node}∩╝ë`}┬╖ ${label}${shard}`;
}

export function shortened(text) {
  const line = text.replaceAll(/\s+/g, ' ').trim();
  return line.length > LONGEST_NOTE ? `${line.slice(0, LONGEST_NOTE)}ΓÇª` : line;
}

function rerunTag(rerun, policy) {
  if (rerun === undefined) return policy === undefined ? 'µ▓íµ£ëσñìΦ╖æ' : `µ▓íµ£ëσñìΦ╖æ∩╝ÜΣ╕ÇΣ╕¬Σ╜£Σ╕ÜσÅ¬σñìΦ╖æσëì ${policy.most} µ¥í`;
  if (rerun.error !== undefined) return 'σñìΦ╖æσç║ΘöÖ';
  const done = rerun.failed + rerun.passed;
  if (done === 0) return 'σñìΦ╖æµ▓íΦ╖æσ«î';
  return `σñìτÄ░ ${rerun.failed}/${done}${rerun.unfinished > 0 ? `∩╝îσÅª ${rerun.unfinished} µ¼íµ▓íΦ╖æσ«î` : ''}`;
}

function verdict(rerun) {
  if (rerun === undefined || rerun.error !== undefined || rerun.failed + rerun.passed === 0) return 'µ▓íµ£ëσñìΦ╖æ';
  if (rerun.passed === 0) return 'µ»Åµ¼íΘâ╜σñìτÄ░';
  return rerun.failed === 0 ? 'σñìΦ╖æΘâ╜ΘÇÜΦ┐ç' : 'µù╢µ£ëµù╢µùá';
}

function evidence(failure) {
  return failure.rerun ?? failure.repeats;
}

function verdictLine(failures) {
  const counts = failures.map(failure => verdict(evidence(failure)));
  const parts = VERDICTS.map(name => [name, counts.filter(count => count === name).length]).filter(([, count]) => count > 0);
  return `σÉîΣ╕ÇµÅÉΣ║ñΣ╕èσñìΦ╖æτÜäτ╗ôµ₧£∩╝êσÅ¬τö¿µ¥Ñσêñµû¡Φâ╜Σ╕ìΦâ╜τ¿│σ«ÜσñìτÄ░∩╝îΣ╜£Σ╕Üτàºµá╖τ«ùσñ▒Φ┤Ñ∩╝ë∩╝Ü${parts.map(([name, count]) => `${name} ${count} µ¥í`).join('∩╝î')}`;
}

function caseLine({ title, status, note, rerun, repeats }, policy, mark) {
  const said = shortened(note);
  const tag = repeats === undefined ? rerunTag(rerun, policy) : `Θçìσñì ${repeats.total} Θüìτ║ó ${repeats.failed} Θüì`;
  return `┬╖ ${mark === undefined ? '' : `[${markText(mark)}]`}[${tag}] ${title}${CASE_STATUSES[status] ?? `∩╝ê${status}∩╝ë`}${said === '' ? '' : `∩╝Ü${said}`}`;
}

function groupedCases(results, markOf) {
  const groups = new Map();
  const add = (place, line) => groups.set(place, [...(groups.get(place) ?? []), line]);
  for (const result of results) {
    const label = result.repeatEach > 1 ? project => `${project}∩╝îµ»Åµ¥í ${result.repeatEach} Θüì` : project => project;
    for (const error of result.errors) add(placeOf(result, 'τö¿Σ╛ïΣ╗ÑσñûτÜäΘöÖΦ»»'), `┬╖ ${shortened(error)}`);
    for (const failure of result.failures) add(placeOf(result, label(failure.project)), caseLine(failure, result.rerun, markOf(result, failure)));
  }
  return [...groups].toSorted(([left], [right]) => left.localeCompare(right));
}

function marker(earlier) {
  if (earlier.every(night => night.missing === true)) return () => undefined;
  const indexes = earlier.map(nightIndex);
  return (result, failure) => crossNight(indexes, result, failure);
}

function crossNightLine(results, markOf, earlier) {
  const marks = results.flatMap(result => result.failures.map(failure => markOf(result, failure))).filter(mark => mark !== undefined);
  if (marks.length === 0) return [];
  const counts = MARK_ORDER.map(kind => [MARK_NAMES[kind], marks.filter(mark => mark.kind === kind).length]).filter(([, count]) => count > 0);
  const lost = earlier.filter(night => night.missing === true).length;
  const compared = `σ»╣τàºσëì ${earlier.length - lost} µÖÜτÜäΦ«░σ╜ò${lost > 0 ? `∩╝îσÅªµ£ë ${lost} µÖÜµ▓íΦ»╗σê░` : ''}`;
  return [`Φ╖¿σñ£µ»öΦ╛â∩╝ê${compared}∩╝ë∩╝Ü${counts.map(([name, count]) => `${name} ${count} µ¥í`).join('∩╝î')}`];
}

function caseLines(groups, fullResults) {
  const lines = [];
  let listed = 0;
  let left = 0;
  for (const [place, cases] of groups) {
    const room = Math.max(0, MOST_CASES - listed);
    if (room > 0) lines.push(place, ...cases.slice(0, room));
    listed += Math.min(room, cases.length);
    left += Math.max(0, cases.length - room);
  }
  if (left > 0) lines.push(`ΓÇªΓÇªσÅªµ£ë ${left} µ¥íµ▓íσêùσç║∩╝îσ«îµò┤τÜäτ╗ôµ₧£σ£¿${fullResults}`);
  return lines;
}

function jobLine({ name, conclusion, step }) {
  return `┬╖ ${name}∩╝Ü${CONCLUSIONS[conclusion] ?? conclusion}${step === undefined ? '' : `∩╝îσ£¿πÇî${step}πÇìΦ┐ÖΣ╕Çµ¡Ñ`}`;
}

function beijingDate(timestamp) {
  return new Date(Date.parse(timestamp) + BEIJING_OFFSET).toISOString().slice(0, 10);
}

function lark(text) {
  return { tag: 'div', text: { tag: 'lark_md', content: text } };
}

export function heading(text) {
  return lark(`**${text}**`);
}

export function plain(lines) {
  return { tag: 'div', text: { tag: 'plain_text', content: lines.join('\n') } };
}

export function button(text, url, type = 'default') {
  return { tag: 'button', type, text: { tag: 'plain_text', content: text }, url };
}

function commitLine({ sha, subject }) {
  const pull = PULL_REQUEST.exec(subject);
  return pull === null ? `┬╖ ${sha.slice(0, 9)} ${shortened(subject)}` : `┬╖ #${pull[2]} ${shortened(pull[1])}`;
}

function runLink(base) {
  return `[${EVENTS[base.event] ?? base.event} ┬╖ ${base.sha.slice(0, 9)}](${base.url})`;
}

function candidateLines(run, { jobs, base, status, total, commits }, listed) {
  const names = jobs.join('πÇü');
  if (base === undefined) return [plain([`${names}∩╝Üµ£ÇΦ┐æ ${MOST_NIGHTS} µ¼íµ»ÅµÖÜΦ┐ÉΦíîσÆîΣ╕èµ¼íσà¿τ╗┐τÜäσÉêσ╣╢σÉÄΦ┐ÉΦíîΘçîΘâ╜µ▓íµ£ëΘÇÜΦ┐çτÜäΦ«░σ╜ò∩╝îσêùΣ╕ìσç║σÇÖΘÇëµÅÉΣ║ñ`])];
  if (status === 'identical') return [lark(`${names}∩╝ÜΣ╕èµ¼íΘÇÜΦ┐çτÜä${runLink(base)}µ╡ïτÜäσ░▒µÿ»Φ┐ÖΣ╕¬µÅÉΣ║ñ∩╝îΣ╣ïσÉÄµ▓íµ£ëµû░µÅÉΣ║ñπÇé`)];
  if (status === 'behind' || status === 'diverged') return [lark(`${names}∩╝ÜΣ╕èµ¼íΘÇÜΦ┐çτÜä${runLink(base)}Σ╕ìσ£¿Φ┐ÖΣ╕¬µÅÉΣ║ñΣ╣ïσëì∩╝îσêùΣ╕ìσç║σÇÖΘÇëµÅÉΣ║ñπÇé`)];
  const fresh = commits.filter(({ sha }) => !listed.has(sha));
  const shown = fresh.slice(0, Math.max(0, MOST_COMMITS - listed.size));
  for (const { sha } of shown) listed.add(sha);
  const repeated = commits.length - fresh.length;
  const left = total - repeated - shown.length;
  const lines = [...(repeated > 0 ? [`Σ╕èΘ¥óσ╖▓σêùσç║τÜä ${repeated} Σ╕¬Σ╕ìσåìΘçìσñì`] : []), ...shown.map(commitLine), ...(left > 0 ? [`ΓÇªΓÇªσÅªµ£ë ${left} Σ╕¬µÅÉΣ║ñ∩╝îσ«îµò┤τÜäσêùΦí¿τé╣πÇîµƒÑτ£ïσà¿Θâ¿πÇì`] : [])];
  const since = lark(`${names}∩╝ÜΣ╗ÄΣ╕èµ¼íΘÇÜΦ┐çτÜä${runLink(base)}τ«ùΦ╡╖ ${total} Σ╕¬µÅÉΣ║ñ∩╝î[µƒÑτ£ïσà¿Θâ¿](${run.repository.html_url}/compare/${base.sha}...${run.head_sha})`);
  return lines.length === 0 ? [since] : [since, plain(lines)];
}

export function candidateSection(run, candidates, inPart) {
  const title = heading('Commits since the last pass');
  if (candidates.error !== undefined) return [title, plain([`Could not list candidate commits: ${shortened(candidates.error)}`])];
  const groups = candidates.groups.map(group => ({ ...group, jobs: group.jobs.filter(inPart) })).filter(group => group.jobs.length > 0);
  const listed = new Set();
  return groups.length === 0 ? [] : [title, ...groups.flatMap(group => candidateLines(run, group, listed))];
}

export function triageUser(value) {
  if (!TRIAGE_NAME.test(value)) throw new Error("FEISHU_E2E_TRIAGE_USER must be the name to write after @, made of letters, digits, '.', '_' or '-'");
  return value;
}

export function triageRequest(user, url) {
  return {
    tag: 'div',
    text: {
      tag: 'lark_md',
      content: `@${triageUser(user)} τ£ïσê░Φ┐Öµ¥íµ╢êµü»σÉÄ∩╝îΦ»╖τ½ïσê╗µëôσ╝ÇΦ┐Öµ¼íΦ┐ÉΦíî [${url}](${url})∩╝îσêåµ₧ÉµèÑΘöÖτÜäµá╣σ¢áµÿ»σô¬Σ╕¬ PR σ╝òσàÑτÜä∩╝îτä╢σÉÄ @ µÅÉΦ┐ÖΣ╕¬ PR τÜäΣ║║∩╝îΦ«⌐σ»╣µû╣σÄ╗Σ┐«πÇé`,
    },
  };
}

function partOf(name) {
  if ([...UNIT_JOBS, COVERAGE_JOB].some(job => name.startsWith(`${job} / `))) return 'unit';
  if (name.startsWith(`${ARTIFACT_JOB} (`)) return 'artifacts';
  if (name.startsWith(PERF_JOB)) return 'perf';
  return name.startsWith(REPEAT_JOB) ? 'repeat' : 'e2e';
}

function somethingFailed(jobs, results) {
  return jobReport(jobs).broken.length > 0 || results.some(result => result.unreadable !== undefined || result.errors.length > 0 || result.failures.length > 0);
}

function caseSection(results, fullResults, history) {
  const earlier = history.slice(0, EARLIER_NIGHTS);
  const markOf = marker(earlier);
  const groups = groupedCases(results, markOf);
  if (groups.length === 0) return [];
  const failures = results.flatMap(result => result.failures);
  const lines = caseLines(groups, fullResults);
  const reran = failures.length > 0 && (results.some(result => result.rerun !== undefined) || failures.some(failure => failure.repeats !== undefined));
  const header = [...(reran ? [verdictLine(failures)] : []), ...crossNightLine(results, markOf, earlier)];
  return [heading(failures.length > 0 ? `µ▓íΘÇÜΦ┐çτÜäτö¿Σ╛ï∩╝ê${failures.length} µ¥í∩╝ë` : 'τö¿Σ╛ïΣ╗ÑσñûτÜäΘöÖΦ»»'), plain([...header, ...lines])];
}

function partSection(run, part, jobs, results, candidates, history) {
  const ran = jobs.filter(job => job.status === 'completed' && job.conclusion !== 'skipped');
  const { broken, skipped } = jobReport(jobs);
  const cases = caseSection(results, part.fullResults, history);
  if (broken.length === 0 && cases.length === 0) return ran.length === 0 ? [] : [{ tag: 'hr' }, lark(`**πÇÉ${part.title}πÇæ**${ran.length} Σ╕¬Σ╜£Σ╕Üσà¿Θâ¿ΘÇÜΦ┐ç`)];
  const elements = [{ tag: 'hr' }, lark(`**πÇÉ${part.title}πÇæ**`)];
  if (broken.length > 0) {
    const lines = broken.map(jobLine);
    if (skipped > 0) lines.push(`σÅªµ£ë ${skipped} Σ╕¬Σ╜£Σ╕ÜΦó½Φ╖│Φ┐ç∩╝îµ▓íµ£ëΦ┐ÉΦíî`);
    elements.push(heading(`µ▓íΘÇÜΦ┐çτÜäΣ╜£Σ╕Ü∩╝ê${broken.length} Σ╕¬∩╝ë`), plain(lines));
  }
  elements.push(...cases);
  if (candidates !== undefined && part.candidates) elements.push(...candidateSection(run, candidates, name => partOf(name) === part.key));
  return elements;
}

export function failureCard({ run, jobs, results, triage, rehearsal = false, candidates, history = [], scorecardLine }) {
  if (!somethingFailed(jobs, results)) return undefined;
  const readable = results.filter(result => result.unreadable === undefined);
  const unreadable = results.filter(result => result.unreadable !== undefined);
  const elements = [plain([`${run.head_branch}@${run.head_sha.slice(0, 9)} ┬╖ ${EVENTS[run.event] ?? run.event}`, ...(scorecardLine === undefined ? [] : [scorecardLine])])];
  for (const part of PARTS) {
    const partJobs = jobs.filter(job => partOf(job.name) === part.key);
    elements.push(...partSection(run, part, partJobs, readable.filter(result => resultPart(result) === part.key), candidates, history));
  }
  if (unreadable.length > 0) elements.push({ tag: 'hr' }, plain(['τ╗ôµ₧£µûçΣ╗╢µ▓íΦ»╗σà¿∩╝îµ£ëΣ║¢τö¿Σ╛ïµ▓íµ£ëσêùσç║', ...unreadable.map(result => `┬╖ ${shortened(result.unreadable)}`)]));
  elements.push(
    { tag: 'hr' },
    { tag: 'note', elements: [{ tag: 'plain_text', content: 'σÉäΣ╜£Σ╕ÜτÜäµèÑσæèσÆîσñ▒Φ┤ÑΘÖäΣ╗╢σ£¿Φ┐ÉΦíîΘí╡τÜä Artifacts Θçî' }] },
    { tag: 'action', actions: [button('µƒÑτ£ïΦ┐Öµ¼íΦ┐ÉΦíî', run.html_url, 'primary')] },
  );
  if (triage !== undefined) elements.push(triageRequest(triage, run.html_url));
  return {
    config: { wide_screen_mode: true },
    header: { template: 'red', title: { tag: 'plain_text', content: `${rehearsal ? REHEARSAL : ''}µ»ÅµÖÜµ╡ïΦ»òµ▓íΘÇÜΦ┐ç ┬╖ ${beijingDate(run.run_started_at ?? run.created_at)}` } },
    elements,
  };
}

export function signature(timestamp, secret) {
  return createHmac('sha256', `${timestamp}\n${secret}`).update('').digest('base64');
}

export async function send({ webhook, secret, card, now = Date.now, fetchImpl = fetch }) {
  const timestamp = String(Math.floor(now() / 1000));
  const response = await fetchImpl(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ timestamp, sign: signature(timestamp, secret), msg_type: 'interactive', card }),
  });
  const text = await response.text();
  let reply;
  try {
    reply = JSON.parse(text);
  } catch {
    reply = undefined;
  }
  const code = reply?.code ?? reply?.StatusCode;
  if (!response.ok || code !== 0) throw new Error(`Feishu did not accept the message: HTTP ${response.status}, ${text.slice(0, 300)}`);
}

export function githubClient({ token, repo, apiUrl = 'https://api.github.com', fetchImpl = fetch }) {
  async function get(path, text = false) {
    const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' };
    const response = await fetchImpl(`${apiUrl}/${path}`, { headers, ...(text && { signal: AbortSignal.timeout(15000) }) });
    if (!response.ok) throw new Error(`GET ${path} failed with HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
    return text ? response.text() : response.json();
  }
  return {
    jobLog: id => get(`repos/${repo}/actions/jobs/${id}/logs`, true),
    run: runId => get(`repos/${repo}/actions/runs/${runId}`),
    jobs: async (runId, attempt) => (await get(`repos/${repo}/actions/runs/${runId}/attempts/${attempt}/jobs?per_page=100`)).jobs,
    recentRuns: options => recentRuns({ get, repo, ...options }),
    commitsBetween: (base, head) => commitsBetween({ get, repo, base, head }),
  };
}

export function unknownOutcomeCard({ runUrl, reason, triage, rehearsal = false }) {
  const elements = [
    plain(['ΘÇÜτƒÑΣ╜£Σ╕Üµ▓íΦâ╜Φ»╗σê░Φ┐Öµ¼íΦ┐ÉΦíîτÜäτ╗ôµ₧£∩╝îΣ╕ìτƒÑΘüôµ£ëµ▓íµ£ëΣ╜£Σ╕Üµ▓íΘÇÜΦ┐çπÇé', `σÄƒσ¢á∩╝Ü${shortened(reason)}`]),
    { tag: 'hr' },
    { tag: 'action', actions: [button('µƒÑτ£ïΦ┐Öµ¼íΦ┐ÉΦíî', runUrl, 'primary')] },
  ];
  if (triage !== undefined) elements.push(triageRequest(triage, runUrl));
  return { config: { wide_screen_mode: true }, header: { template: 'orange', title: { tag: 'plain_text', content: `${rehearsal ? REHEARSAL : ''}µ»ÅµÖÜµ╡ïΦ»ò∩╝Üµ▓íΦâ╜Φ»╗σê░τ╗ôµ₧£` } }, elements };
}

async function basesFor(github, run, names) {
  const window = { workflow: run.workflow_id, currentRunId: run.id, createdBefore: run.created_at };
  const pushes = await github.recentRuns({ ...window, event: 'push', status: 'success', most: 1 });
  const nights = await github.recentRuns({ ...window, event: 'schedule', most: MOST_NIGHTS });
  const bases = new Map();
  for (const candidate of [...pushes, ...nights].toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const pending = names.filter(name => !bases.has(name));
    if (pending.length === 0) break;
    const passed = new Set((await github.jobs(candidate.id, candidate.attempt)).filter(job => job.conclusion === 'success').map(job => job.name));
    for (const name of pending) if (passed.has(name)) bases.set(name, candidate);
  }
  return bases;
}

async function candidatesFor(github, run, jobs) {
  const names = jobReport(jobs).broken.map(job => job.name);
  try {
    const bases = await basesFor(github, run, names);
    const groups = [];
    for (const name of names) {
      const base = bases.get(name);
      const group = groups.find(entry => entry.base?.id === base?.id);
      if (group === undefined) groups.push({ jobs: [name], base });
      else group.jobs.push(name);
    }
    const ordered = groups.toSorted((a, b) => (b.base?.createdAt ?? '').localeCompare(a.base?.createdAt ?? ''));
    return { groups: await Promise.all(ordered.map(async group => (group.base === undefined ? group : { ...group, ...(await github.commitsBetween(group.base.sha, run.head_sha)) }))) };
  } catch (error) {
    return { error: error.message };
  }
}

async function earlierNights(loadHistory, run) {
  try {
    return await loadHistory(run);
  } catch (error) {
    return { history: [], problems: [`µ▓íΦâ╜Φ»╗σê░σëìσçáµÖÜτÜäΦ«░σ╜ò∩╝Ü${shortened(error.message)}`] };
  }
}

export async function interruptedShards({ jobs, github, catalog, run }) {
  const cancelled = jobs.filter(job => ['cancelled', 'timed_out'].includes(job.conclusion)
    && /^(?:(?:Windows|macOS) )?(?:tui|acp|web|desktop|repeat cases three times)\b/i.test(job.name));
  return Promise.all(cancelled.map(async job => {
    const info = { job: job.name, jobId: job.id, complete: false };
    try {
      if (!catalog || !github.jobLog || !Number.isSafeInteger(job.id)) return info;
      const log = await github.jobLog(job.id);
      return { ...info, ...partialEvidence(log, catalog, run, job.name) };
    } catch {
      return info;
    }
  }));
}

export async function notify({ runId, runUrl, resultsDir, resultsDownloadFailed = false, triage, rehearsal = false, github, post, loadHistory = async () => ({ history: [], problems: [] }), metrics = { documents: [], problems: [] }, featureMap, mapForRun, catalog, write = () => {} }) {
  let card;
  try {
    const run = await github.run(runId);
    const jobs = await github.jobs(runId, run.run_attempt);
    const results = [...readResults(resultsDir), ...(resultsDownloadFailed ? [{ unreadable: 'Σ╕ïΦ╜╜ e2e-results-* artifact σñ▒Φ┤Ñ' }] : [])];
    const record = nightRecord({ run, jobs, results });
    const partial = await interruptedShards({ jobs, github, catalog, run });
    if (partial.length) record.interruptedShards = partial;
    const { history, problems } = await earlierNights(loadHistory, run);
    const map = mapForRun ? mapForRun(run.head_sha) : featureMap;
    const scores = scorecard({ record, history, metricDocuments: metrics.documents, problems: [...metrics.problems, ...problems], featureMap: map, catalog });
    if (scores.execution) record.execution = scores.execution;
    if (catalog?.commit === record.run.sha && catalog?.reports?.length) record.journeyCatalog = journeyCatalog(catalog);
    write({ record, scorecard: scores });
    if (!somethingFailed(jobs, results)) return scores.execution?.complete === false || scores.repeatExecution?.problems.length ? 'incomplete' : 'passed';
    card = failureCard({ run, jobs, results, triage, rehearsal, candidates: await candidatesFor(github, run, jobs), history, scorecardLine: scores.headline });
  } catch (error) {
    await post(unknownOutcomeCard({ runUrl, reason: error.message, triage, rehearsal }));
    throw error;
  }
  await post(card);
  return 'posted';
}

async function main() {
  const { values } = parseArgs({
    options: {
      'results-dir': { type: 'string' },
      'run-id': { type: 'string' },
      repo: { type: 'string' },
      rehearsal: { type: 'boolean', default: false },
      'results-download-failed': { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      'history-dir': { type: 'string' },
      'metrics-dir': { type: 'string' },
      'metrics-download-failed': { type: 'boolean', default: false },
      'case-catalog': { type: 'string' },
      'record-out': { type: 'string' },
      'scorecard-out': { type: 'string' },
    },
  });
  const dryRun = values['dry-run'];
  const settings = {
    '--results-dir': values['results-dir'],
    GITHUB_RUN_ID: values['run-id'] ?? process.env.GITHUB_RUN_ID,
    GITHUB_REPOSITORY: values.repo ?? process.env.GITHUB_REPOSITORY,
    GH_TOKEN: process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN,
    ...(dryRun
      ? {}
      : {
          FEISHU_E2E_WEBHOOK: process.env.FEISHU_E2E_WEBHOOK,
          FEISHU_E2E_SECRET: process.env.FEISHU_E2E_SECRET,
          FEISHU_E2E_TRIAGE_USER: process.env.FEISHU_E2E_TRIAGE_USER,
        }),
  };
  const missing = Object.entries(settings)
    .filter(([, value]) => value === undefined || value === '')
    .map(([name]) => name);
  if (missing.length > 0) throw new Error(`Missing ${missing.join(', ')}; the Feishu webhook, its signing secret and the user to mention are repository secrets`);
  if (!RUN_ID.test(settings.GITHUB_RUN_ID)) throw new Error(`The run ID must be a number, got ${JSON.stringify(settings.GITHUB_RUN_ID)}`);
  if (!dryRun && !settings.FEISHU_E2E_WEBHOOK.startsWith('https://')) throw new Error('FEISHU_E2E_WEBHOOK must be an https:// address');
  const triageValue = settings.FEISHU_E2E_TRIAGE_USER ?? process.env.FEISHU_E2E_TRIAGE_USER;
  const triage = triageValue === undefined || triageValue === '' ? undefined : triageUser(triageValue);
  const github = githubClient({ token: settings.GH_TOKEN, repo: settings.GITHUB_REPOSITORY, apiUrl: process.env.GITHUB_API_URL });
  const post = dryRun
    ? async card => console.log(JSON.stringify(card, null, 2))
    : card => send({ webhook: settings.FEISHU_E2E_WEBHOOK, secret: settings.FEISHU_E2E_SECRET, card });
  const runUrl = `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${settings.GITHUB_REPOSITORY}/actions/runs/${settings.GITHUB_RUN_ID}`;
  const rehearsal = values.rehearsal;
  const resultsDownloadFailed = values['results-download-failed'];
  const historyDir = values['history-dir'];
  const loadHistory = async run => {
    if (historyDir === undefined) return { history: [], problems: [] };
    const { nights, problems } = await downloadHistory({ github, run, dir: historyDir, download: ghDownload(settings.GITHUB_REPOSITORY) });
    console.log(`Read the records of ${nights.filter(night => night.missing !== true).length} of the last ${nights.length} nightly runs.`);
    const load = id => previousCatalog(settings.GITHUB_REPOSITORY, historyDir, id);
    let remaining = COVERAGE_NIGHTS - 1;
    const history = nights.map(night => night.missing || remaining-- <= 0 ? night : withHistoricalCatalog(night, load));
    return { history, problems };
  };
  const read = values['metrics-dir'] === undefined ? { documents: [], problems: [] } : readMetricDocuments(values['metrics-dir']);
  const metrics = values['metrics-download-failed'] ? { ...read, problems: [...read.problems, 'Σ╕ïΦ╜╜ nightly-metrics-* artifact σñ▒Φ┤Ñ'] } : read;
  const write = ({ record, scorecard: card }) => {
    for (const [path, content] of [
      [values['record-out'], record],
      [values['scorecard-out'], card],
    ]) {
      if (path === undefined) continue;
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, `${JSON.stringify(content)}\n`);
    }
    const summary = process.env.GITHUB_STEP_SUMMARY;
    if (summary !== undefined && summary !== '') appendFileSync(summary, scorecardMarkdown(card));
    console.log(card.headline);
  };
  const outcome = await notify({ runId: settings.GITHUB_RUN_ID, runUrl, resultsDir: settings['--results-dir'], resultsDownloadFailed, triage, rehearsal, github, post, loadHistory, metrics, mapForRun: loadRunMap, catalog: readCaseCatalog(values['case-catalog']), write });
  if (outcome === 'incomplete') console.warn('::warning::Incomplete E2E evidence. See the run summary for missing reports and cases.');
  else if (outcome === 'passed') console.log(`Every job of run ${settings.GITHUB_RUN_ID} passed; nothing was sent to Feishu.`);
  else console.log(dryRun ? 'Printed the Feishu card above instead of sending it (--dry-run).' : 'Posted the failed jobs and cases to Feishu.');
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) await main();
