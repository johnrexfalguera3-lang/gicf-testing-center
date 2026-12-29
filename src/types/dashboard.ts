import { WatsonsDashboardTelemetry } from '../data/watsonsSimulations';

export type TabId =
  | 'dashboard'
  | 'simulations'
  | 'admin_users'
  | 'sroci_academy';

export interface DashboardKpis {
  completedSimulations: number;
  assignedDrills: number;
  totalAttempts: number;
  avgScorePercent: number;
  passRatePercent: number;
  passedScenarios: number;
  activeModules: number;
  needsRetake: number;
}

export interface ProficiencyTrendPoint {
  label: string;
  score: number;
  target: number;
}

export interface ScenarioBreakdownItem {
  scenario: string;
  completed: number;
}

export interface AgentDashboardData {
  accountName: string;
  lob: 'Voice' | 'Chat' | 'Email';
  agentName: string;
  cohortStage: string;
  kpis: DashboardKpis;
  proficiencyTrend: ProficiencyTrendPoint[];
  scenarioBreakdown: ScenarioBreakdownItem[];
}

export interface SimulationLiveTelemetry {
  completedStagesCount: number;
  totalStagesCount: number;
  stageAttemptsCount: number;
  dynamicXp: number;
  xpStreak: number;
  topicCounts: {
    'Ramp & Sourcing': number;
    'Screening & Validation': number;
    'Walk-In & Tracker': number;
  };
  watsons?: WatsonsDashboardTelemetry;
}