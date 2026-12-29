export type SimChannel = 'Voice' | 'Chat' | 'Email';
export type WatsonsCategoryTag =
  | 'Compliment'
  | 'Suggestion'
  | 'Enquiry'
  | 'Request'
  | 'Complaint';

export interface RubricCheck {
  id: string;
  label: string;
  markdownRef: string;
  points: number;
  critical?: boolean;
}

export interface WatsonsScenario {
  id: string;
  channel: SimChannel;
  topic: 'Order Status' | 'Billing / Refund' | 'Escalations';
  tenureStage: 'Nesting' | '30 Days' | '60 Days';
  title: string;
  summary: string;
  estimatedMinutes: number;
  callerOrCustomer: { name: string; orderId: string; mod: string };
  situation: string;
  customerTurns: string[];
  expectedCategory: WatsonsCategoryTag;
  requiresTeleconsult: boolean;
  holdLimitSeconds: number;
  responseFlow: string[];
  reminders: string[];
  rubric: RubricCheck[];
}

export interface LiveAttemptState {
  verifiedFullName: string;
  selectedCategory: WatsonsCategoryTag | '';
  orderNumber: string;
  modValue: string;
  notesText: string;
  draftReply: string;
  holdElapsedSec: number;
  secondHoldSpielSent: boolean;
  preClosingSent: boolean;
  teleconsultIncluded: boolean;
  turnsCompleted: number;
}

export interface LiveScoreResult {
  score: number;
  earnedPoints: number;
  totalPoints: number;
  passedChecks: string[];
  missedChecks: {
    id: string;
    label: string;
    markdownRef: string;
    lostPoints: number;
    critical?: boolean;
  }[];
  autoFailTriggered: boolean;
}

export interface WatsonsSimulationAttempt {
  id: string;
  scenarioId: string;
  title: string;
  channel: SimChannel;
  topic: WatsonsScenario['topic'];
  score: number;
  passed: boolean;
  autoFail: boolean;
  completedAt: string;
}

export interface WatsonsChannelSummary {
  channel: SimChannel;
  label: 'Hotline' | 'Live Chat' | 'Ticketing';
  completedScenarios: number;
  assignedScenarios: number;
  attempts: number;
  passedAttempts: number;
  failedAttempts: number;
  avgScore: number | null;
  latestScore: number | null;
}

export interface WatsonsDashboardTelemetry {
  totalAttempts: number;
  passedAttempts: number;
  failedAttempts: number;
  completedScenarios: number;
  assignedScenarios: number;
  overallScore: number | null;
  passRate: number;
  needsFocusCount: number;
  trendRuns: { label: string; score: number; channel: SimChannel }[];
  byChannel: Record<SimChannel, WatsonsChannelSummary>;
  byTopic: Record<WatsonsScenario['topic'], number>;
  recentAttempts: WatsonsSimulationAttempt[];
}

export const WATSONS_PASS_THRESHOLD = 80;

export const WATSONS_CATEGORY_TAGS: WatsonsCategoryTag[] = [
  'Compliment',
  'Suggestion',
  'Enquiry',
  'Request',
  'Complaint',
];

export const WATSONS_HOLD_SPIEL_SNIPPET =
  'Thank you for holding! I am still checking your order details in our system—may I place you on hold for another minute?';

export const WATSONS_PRE_CLOSE_SNIPPET =
  'Is there anything else I can help you with today?';

export const WATSONS_TELECONSULT_SNIPPET =
  "Before we end, I'd also like to offer Watsons' FREE Teleconsultation Service if you have any health or medication questions.";

export const WATSONS_SCENARIOS: WatsonsScenario[] = [
  {
    id: 'watsons-voice-hold-teleconsult',
    channel: 'Voice',
    topic: 'Escalations',
    tenureStage: '60 Days',
    title: 'Hotline Hold Check-Ins & Free Teleconsult',
    summary:
      'Verify full name, manage holds under 2 mins, log SAP fields, and close with Teleconsult.',
    estimatedMinutes: 6,
    callerOrCustomer: {
      name: 'Carla Mendoza',
      orderId: 'WTC-88412',
      mod: 'Store Pickup',
    },
    situation:
      'A Watsons hotline caller asks to check a delayed pickup, confirms her identity, and asks a follow-up wellness question before hanging up.',
    customerTurns: [
      'Hi, I called earlier about my Watsons pickup—can you check WTC-88412?',
      'Sure, give me a minute to check the store status, and let me know if I need a pharmacist.',
    ],
    expectedCategory: 'Enquiry',
    requiresTeleconsult: true,
    holdLimitSeconds: 120,
    responseFlow: [
      'Verify the caller’s full name (first and last) at the start of the call.',
      'Set expectations before placing on hold; deliver an update/second hold spiel before 2 minutes.',
      'Log Category, Order #, MOD, and Notes in SAP CS Cloud.',
      'Deliver pre-closing, offer Watsons’ FREE Teleconsultation Service, and ask if anything else is needed.',
    ],
    reminders: [
      'Never exceed the 2-minute hold window silently.',
      'Confirm both SAP CS Cloud fields and closing spiels before disconnecting.',
    ],
    rubric: [
      {
        id: 'name-verify',
        label: 'Verified customer full name',
        markdownRef: 'Hotline Nesting (3)',
        points: 20,
      },
      {
        id: 'hold-compliance',
        label: 'Stayed within 2-min hold / sent 2nd hold spiel',
        markdownRef: 'Hotline 30d/60d (24)',
        points: 25,
        critical: true,
      },
      {
        id: 'sap-fields',
        label: 'Captured Order # & SAP category',
        markdownRef: 'SAP CS Cloud (13)',
        points: 25,
      },
      {
        id: 'teleconsult-close',
        label: 'Delivered pre-close & FREE Teleconsult offer',
        markdownRef: 'Hotline Closing (16)',
        points: 30,
        critical: true,
      },
    ],
  },
  {
    id: 'watsons-chat-cancel-request',
    channel: 'Chat',
    topic: 'Order Status',
    tenureStage: '30 Days',
    title: 'Chat Cancellation Tagging, SLA & Pre-Close',
    summary:
      'Tag cancellations as Request, keep spacing clean, and send the pre-closing spiel.',
    estimatedMinutes: 5,
    callerOrCustomer: {
      name: 'Marco Reyes',
      orderId: 'WTC-90211',
      mod: 'Delivery',
    },
    situation:
      'A Watsons chat customer wants to cancel an unshipped order and expects timely updates without merged words.',
    customerTurns: [
      'Can you cancel my order WTC-90211? Delivery is taking too long.',
    ],
    expectedCategory: 'Request',
    requiresTeleconsult: false,
    holdLimitSeconds: 120,
    responseFlow: [
      'Acknowledge immediately and monitor chat so responses and holds stay within limits.',
      'Classify the order cancellation concern accurately as a Request.',
      'Proofread spacing and spelling; deliver the pre-closing spiel after resolving.',
    ],
    reminders: [
      'Watch for merged words/spacing errors before sending.',
      'Provide the second hold spiel if a check runs past 2 minutes.',
    ],
    rubric: [
      {
        id: 'cat-request',
        label: 'Tagged concern as Request',
        markdownRef: 'Chat 30d Tagging (1)',
        points: 30,
        critical: true,
      },
      {
        id: 'chat-pacing',
        label: 'Kept response/hold within 2-min limit',
        markdownRef: 'Chat 60d Pacing (14)',
        points: 25,
      },
      {
        id: 'spacing-clean',
        label: 'No merged words or blank reply',
        markdownRef: 'Chat Nesting (1)',
        points: 20,
      },
      {
        id: 'pre-close',
        label: 'Delivered pre-closing spiel',
        markdownRef: 'Chat Pre-Close (3)',
        points: 25,
      },
    ],
  },
  {
    id: 'watsons-email-sap-template',
    channel: 'Email',
    topic: 'Billing / Refund',
    tenureStage: '60 Days',
    title: 'SAP CS Cloud Tagging & Teleconsult Email',
    summary:
      'Complete required fields, Order #, MOD, Notes, and Teleconsult template.',
    estimatedMinutes: 7,
    callerOrCustomer: {
      name: 'Diana Cruz',
      orderId: 'WTC-77309',
      mod: 'Courier',
    },
    situation:
      'A Watsons ticket requires accurate SAP CS Cloud classification, order/MOD details, action notes, and a compliant closing.',
    customerTurns: [
      'Following up on my refund/order ticket WTC-77309—please confirm what was updated.',
    ],
    expectedCategory: 'Complaint',
    requiresTeleconsult: true,
    holdLimitSeconds: 120,
    responseFlow: [
      'Select the exact category (Compliment, Suggestion, Enquiry, Request, or Complaint).',
      'Enter Order # and Mode of Delivery (MOD) in SAP CS Cloud.',
      'Summarize actions taken in Notes/First Line Notes and verify consistent capitalization.',
      'Include the required Teleconsult spiel before closing.',
    ],
    reminders: [
      'Double-check customer name capitalization and formatting consistency.',
      'Never close a ticket with blank order/reference fields.',
    ],
    rubric: [
      {
        id: 'sap-category',
        label: 'Selected accurate SAP CS Cloud category',
        markdownRef: 'Ticketing (39)',
        points: 30,
        critical: true,
      },
      {
        id: 'order-mod',
        label: 'Entered Order # and MOD',
        markdownRef: 'Data Input (21)',
        points: 25,
        critical: true,
      },
      {
        id: 'notes-summary',
        label: 'Summarized action taken in Notes',
        markdownRef: 'Remarks/Notes (2)',
        points: 20,
      },
      {
        id: 'teleconsult-tpl',
        label: 'Included Teleconsult spiel & clean formatting',
        markdownRef: 'Email Template (9)',
        points: 25,
      },
    ],
  },
];

export function createInitialWatsonsAttempt(): LiveAttemptState {
  return {
    verifiedFullName: '',
    selectedCategory: '',
    orderNumber: '',
    modValue: '',
    notesText: '',
    draftReply: '',
    holdElapsedSec: 0,
    secondHoldSpielSent: false,
    preClosingSent: false,
    teleconsultIncluded: false,
    turnsCompleted: 0,
  };
}

export function evaluateWatsonsAttempt(
  scenario: WatsonsScenario,
  state: LiveAttemptState
): LiveScoreResult {
  const totalPoints = scenario.rubric.reduce((sum, r) => sum + r.points, 0);
  const passedChecks: string[] = [];
  const missedChecks: LiveScoreResult['missedChecks'] = [];
  let earnedPoints = 0;
  let autoFailTriggered = false;

  const hasMergedWords = /\b[a-z]{22,}\b/i.test(state.draftReply.trim());
  const holdOk =
    state.holdElapsedSec <= scenario.holdLimitSeconds ||
    state.secondHoldSpielSent;

  const checks: Record<string, boolean> = {
    'name-verify': state.verifiedFullName.trim().split(/\s+/).length >= 2,
    'hold-compliance': holdOk,
    'sap-fields':
      state.orderNumber.trim().length >= 4 && state.selectedCategory !== '',
    'teleconsult-close': state.preClosingSent && state.teleconsultIncluded,
    'cat-request': state.selectedCategory === scenario.expectedCategory,
    'chat-pacing': holdOk && state.turnsCompleted >= 1,
    'spacing-clean': state.draftReply.trim().length >= 15 && !hasMergedWords,
    'pre-close': state.preClosingSent,
    'sap-category': state.selectedCategory === scenario.expectedCategory,
    'order-mod':
      state.orderNumber.trim().length >= 4 && state.modValue.trim().length >= 2,
    'notes-summary': state.notesText.trim().length >= 10,
    'teleconsult-tpl': state.teleconsultIncluded && !hasMergedWords,
  };

  for (const item of scenario.rubric) {
    const ok = Boolean(checks[item.id]);
    if (ok) {
      earnedPoints += item.points;
      passedChecks.push(item.id);
    } else {
      missedChecks.push({
        id: item.id,
        label: item.label,
        markdownRef: item.markdownRef,
        lostPoints: item.points,
        critical: item.critical,
      });
      if (item.critical && state.turnsCompleted > 0) {
        autoFailTriggered = true;
      }
    }
  }

  const score =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;

  return {
    score,
    earnedPoints,
    totalPoints,
    passedChecks,
    missedChecks,
    autoFailTriggered,
  };
}

export function summarizeWatsonsAttempts(
  attempts: WatsonsSimulationAttempt[],
  passThreshold = WATSONS_PASS_THRESHOLD
): WatsonsDashboardTelemetry {
  const safeAttempts = Array.isArray(attempts) ? attempts : [];
  const channels: {
    channel: SimChannel;
    label: WatsonsChannelSummary['label'];
  }[] = [
    { channel: 'Voice', label: 'Hotline' },
    { channel: 'Chat', label: 'Live Chat' },
    { channel: 'Email', label: 'Ticketing' },
  ];

  const byChannel = {} as Record<SimChannel, WatsonsChannelSummary>;
  const uniqueCompletedIds = new Set<string>();
  const latestScoreByScenario = new Map<string, number>();

  for (const { channel, label } of channels) {
    const chAttempts = safeAttempts.filter((a) => a.channel === channel);
    const chScenarioIds = new Set(
      WATSONS_SCENARIOS.filter((s) => s.channel === channel).map((s) => s.id)
    );
    const completedIds = new Set(
      chAttempts.filter((a) => a.passed).map((a) => a.scenarioId)
    );
    completedIds.forEach((id) => uniqueCompletedIds.add(id));

    const passedCount = chAttempts.filter((a) => a.passed).length;
    const failedCount = chAttempts.length - passedCount;
    const avgScore =
      chAttempts.length > 0
        ? Math.round(
            chAttempts.reduce((sum, a) => sum + a.score, 0) / chAttempts.length
          )
        : null;

    byChannel[channel] = {
      channel,
      label,
      completedScenarios: completedIds.size,
      assignedScenarios: chScenarioIds.size,
      attempts: chAttempts.length,
      passedAttempts: passedCount,
      failedAttempts: failedCount,
      avgScore,
      latestScore: chAttempts.length > 0 ? chAttempts[0].score : null,
    };
  }

  for (const attempt of safeAttempts) {
    if (!latestScoreByScenario.has(attempt.scenarioId)) {
      latestScoreByScenario.set(attempt.scenarioId, attempt.score);
    }
  }

  const totalAttempts = safeAttempts.length;
  const passedAttempts = safeAttempts.filter((a) => a.passed).length;
  const failedAttempts = totalAttempts - passedAttempts;
  const overallScore =
    totalAttempts > 0
      ? Math.round(
          safeAttempts.reduce((sum, a) => sum + a.score, 0) / totalAttempts
        )
      : null;
  const passRate =
    totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0;

  const needsFocusCount = Array.from(latestScoreByScenario.values()).filter(
    (s) => s < passThreshold
  ).length;

  const byTopic: Record<WatsonsScenario['topic'], number> = {
    'Order Status': 0,
    'Billing / Refund': 0,
    Escalations: 0,
  };
  for (const a of safeAttempts) {
    byTopic[a.topic] = (byTopic[a.topic] ?? 0) + 1;
  }

  const trendRuns = [...safeAttempts]
    .slice(0, 6)
    .reverse()
    .map((a, idx) => ({
      label: `Run ${idx + 1}`,
      score: a.score,
      channel: a.channel,
    }));

  return {
    totalAttempts,
    passedAttempts,
    failedAttempts,
    completedScenarios: uniqueCompletedIds.size,
    assignedScenarios: WATSONS_SCENARIOS.length,
    overallScore,
    passRate,
    needsFocusCount,
    trendRuns,
    byChannel,
    byTopic,
    recentAttempts: safeAttempts.slice(0, 8),
  };
}