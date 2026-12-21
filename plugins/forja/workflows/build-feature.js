export const meta = {
  name: 'build-feature',
  description: 'Build the slices of one forja feature in series: builder, then reviewer, at most two rounds per slice',
  whenToUse: 'A planned forja feature whose user decisions are already resolved. Args: {dossier, slices: [ids], branch, date, worktree?, lenses?, rounds?, changed?}',
  phases: [
    { title: 'Build', detail: 'one feature-builder per slice and round' },
    { title: 'Review', detail: 'one feature-reviewer per slice and round, plus lenses only where asked' },
  ],
}

// Args: {dossier, slices: [..ids], branch, date, worktree?,
//   lenses?:  {"<slice>": ["<focus>", ...]},
//   rounds?:  {"<slice>": n}   rounds already used (the Round column), when resuming
//   changed?: {"<slice>": "..."}  the "Changed" line of the first brief, when resuming}
// The loop lives here so the coordinator's context receives only the result.
// A workflow cannot ask the user anything: it stops and reports instead.
// Syntax check: the top-level return makes `node --check` fail on the bare
// file; wrap the body (everything after `meta`) in `async function` in a
// temporary .mjs and check that.

const input = typeof args === 'string' ? JSON.parse(args) : args || {}
const dossier = input.dossier
const slices = Array.isArray(input.slices) ? input.slices : []
const branch = input.branch
const date = input.date
const tree = input.worktree || 'current'
const lensMap = input.lenses || {}
const usedRounds = input.rounds || {}
const changedMap = input.changed || {}

if (!dossier || !slices.length || !branch || !date) {
  throw new Error('build-feature needs args {dossier, slices: [ids], branch, date}')
}
if (/^(main|master)$/.test(branch)) {
  throw new Error('build-feature needs a work branch, not ' + branch)
}

const MAX_ROUNDS = 2
const MAX_LENSES = 3
const idMatch = /FEAT-\d+/.exec(dossier)
const feature = idMatch ? idMatch[0] : 'FEAT'
let agents = 0

const BUILDER_SCHEMA = {
  type: 'object',
  properties: {
    outcome: {
      type: 'string',
      enum: ['in-review', 'incomplete', 'needs-decision', 'not-reviewable'],
      description: 'in-review: the delivery gate passed. incomplete: stopped at a checkpoint. needs-decision: a user decision is missing. not-reviewable: the environment prevents verifying.',
    },
    summary: { type: 'string', description: 'Your report, five lines at most. If incomplete: what is missing and the cut point.' },
  },
  required: ['outcome', 'summary'],
}

const REVIEWER_SCHEMA = {
  type: 'object',
  properties: {
    verdict: {
      type: 'string',
      enum: ['accepted', 'returned', 'returned-minor', 'needs-decision', 'not-reviewable'],
    },
    summary: { type: 'string', description: 'The reason in one line, then the blockers or pending items, five lines at most.' },
    commit: { type: 'string', description: 'Short hash of the slice commit, when accepted and committed.' },
  },
  required: ['verdict', 'summary'],
}

const LENS_SCHEMA = {
  type: 'object',
  properties: {
    findings: { type: 'integer', description: 'How many findings you wrote to the lens file.' },
    file: { type: 'string', description: 'Path of the lens file you wrote.' },
  },
  required: ['findings'],
}

// The fixed five-line brief. No rules: each agent carries its own.
function brief(slice, round, changed, focus) {
  const lines = [
    `Dossier: ${dossier}`,
    `Slice: ${slice}, round ${round}`,
    `Tree: ${tree}, branch ${branch}`,
    `Changed since last round: ${changed}`,
    `Today: ${date}`,
  ]
  if (focus) lines.push(`Focus: ${focus}`)
  return lines.join('\n')
}

function build(slice, round, changed, suffix) {
  agents++
  return agent(brief(slice, round, changed), {
    agentType: 'forja:feature-builder',
    schema: BUILDER_SCHEMA,
    phase: 'Build',
    label: `${feature} s${slice} r${round} builder${suffix || ''}`,
  })
}

async function review(slice, round, changed) {
  const asked = lensMap[String(slice)] || []
  const lenses = asked.slice(0, MAX_LENSES)
  if (asked.length > MAX_LENSES) {
    log(`${feature} s${slice}: ${asked.length} lenses asked, running ${MAX_LENSES}; dropped: ${asked.slice(MAX_LENSES).join(', ')}`)
  }
  let lensNote = ''
  // Lenses only on the first round: the second is limited to the delta.
  if (round === 1 && lenses.length) {
    agents += lenses.length
    const done = await parallel(lenses.map((focus, i) => () =>
      agent(brief(slice, round, changed, focus), {
        agentType: 'forja:feature-reviewer',
        schema: LENS_SCHEMA,
        phase: 'Review',
        label: `${feature} s${slice} r${round} lens${i + 1}`,
      })))
    lensNote = `; ${done.filter(Boolean).length} lens file(s) in the slice's evidence folder to confirm`
  }
  agents++
  return agent(brief(slice, round, changed + lensNote), {
    agentType: 'forja:feature-reviewer',
    schema: REVIEWER_SCHEMA,
    phase: 'Review',
    label: `${feature} s${slice} r${round} reviewer`,
  })
}

async function runSlice(slice) {
  // Resuming: the rounds a slice already used count against the cap.
  const start = (Number(usedRounds[String(slice)]) || 0) + 1
  if (start > MAX_ROUNDS) {
    return { slice, rounds: start - 1, verdict: 'returned', summary: 'Already returned twice: rethink or split the slice.' }
  }
  let changed = changedMap[String(slice)] || (start > 1
    ? `returned in round ${start - 1}; read only the last review entry of this slice`
    : 'first round')
  for (let round = start; round <= MAX_ROUNDS; round++) {
    let built = await build(slice, round, changed)
    if (built && built.outcome === 'incomplete') {
      // Checkpoint: one fresh builder with a clean context, then stop.
      log(`${feature} s${slice} r${round}: builder stopped at a checkpoint, relaunching once`)
      built = await build(
        slice, round,
        'the previous builder stopped at a checkpoint; continue from the cut point in its entry',
        ' cont')
    }
    if (!built) {
      return { slice, rounds: round, verdict: 'agent-failed', summary: 'The builder returned nothing: relaunch it, same round.' }
    }
    if (built.outcome !== 'in-review') {
      return { slice, rounds: round, verdict: built.outcome, summary: built.summary }
    }

    const reviewed = await review(slice, round, changed)
    if (!reviewed) {
      return { slice, rounds: round, verdict: 'agent-failed', summary: 'The reviewer returned nothing: relaunch it, same round.' }
    }
    if (reviewed.verdict === 'accepted') {
      return { slice, rounds: round, verdict: 'accepted', summary: reviewed.summary, commit: reviewed.commit || null }
    }
    if (reviewed.verdict !== 'returned' && reviewed.verdict !== 'returned-minor') {
      // needs-decision, not-reviewable: no round of building fixes these.
      return { slice, rounds: round, verdict: reviewed.verdict, summary: reviewed.summary }
    }
    if (round === MAX_ROUNDS) {
      return {
        slice, rounds: round, verdict: reviewed.verdict,
        summary: `Second return, no third round: rethink or split the slice. ${reviewed.summary}`,
      }
    }
    log(`${feature} s${slice}: ${reviewed.verdict} in round ${round}, going to round ${round + 1}`)
    changed = `${reviewed.verdict} in round ${round}; read only the last review entry of this slice`
  }
}

const results = []
let stopped = null
for (const slice of slices) {
  const result = await runSlice(slice)
  results.push(result)
  if (result.verdict !== 'accepted') {
    stopped = { slice, verdict: result.verdict }
    const left = slices.length - results.length
    log(`${feature}: stopped at slice ${slice} (${result.verdict}); ${left} slice(s) not started`)
    break
  }
}

return {
  feature,
  branch,
  delivered: !stopped,
  stopped,
  slices: results,
  rounds: results.map(r => r.rounds),
  agents,
}
