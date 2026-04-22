/**
 * Resistance Pattern Analyzer
 *
 * Analyzes local antibiogram data to identify antimicrobial resistance patterns,
 * recommend narrowest-spectrum effective antibiotics, and flag emerging resistance threats.
 *
 * @module resistance-analyzer
 * @license GPL-3.0
 * @author OliWoods Foundation
 */

import { z } from 'zod';

// ── Schemas ──────────────────────────────────────────────────────────────────

export const OrganismSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  gramStain: z.enum(['positive', 'negative', 'variable', 'none']),
  category: z.enum(['bacteria', 'fungi', 'mycobacteria', 'parasite']),
  clinicalSignificance: z.enum(['critical', 'high', 'moderate', 'low']),
});

export const SusceptibilityResultSchema = z.object({
  organismId: z.string().uuid(),
  antibioticId: z.string().uuid(),
  antibioticName: z.string(),
  mic: z.number().positive().optional(),
  interpretation: z.enum(['susceptible', 'intermediate', 'resistant', 'not-tested']),
  breakpointStandard: z.enum(['CLSI', 'EUCAST']),
  testMethod: z.enum(['disk-diffusion', 'broth-microdilution', 'etest', 'automated']),
  testedAt: z.string().datetime(),
});

export const AntibiogramEntrySchema = z.object({
  organismName: z.string(),
  totalIsolates: z.number().int().positive(),
  antibioticSusceptibilities: z.array(z.object({
    antibioticName: z.string(),
    percentSusceptible: z.number().min(0).max(100),
    sampleSize: z.number().int().positive(),
    trend: z.enum(['improving', 'stable', 'declining', 'critical']),
  })),
  reportingPeriod: z.object({
    start: z.string().datetime(),
    end: z.string().datetime(),
  }),
  facilityId: z.string(),
});

export const ResistanceAlertSchema = z.object({
  id: z.string().uuid(),
  severity: z.enum(['critical', 'warning', 'info']),
  organismName: z.string(),
  antibioticName: z.string(),
  currentResistanceRate: z.number().min(0).max(100),
  previousResistanceRate: z.number().min(0).max(100),
  changePercent: z.number(),
  message: z.string(),
  recommendedActions: z.array(z.string()),
  detectedAt: z.string().datetime(),
});

export const SpectrumRecommendationSchema = z.object({
  antibioticName: z.string(),
  spectrumWidth: z.enum(['narrow', 'moderate', 'broad', 'extended']),
  localSusceptibilityPercent: z.number().min(0).max(100),
  route: z.enum(['oral', 'iv', 'im', 'topical']),
  renalAdjustmentNeeded: z.boolean(),
  hepaticAdjustmentNeeded: z.boolean(),
  commonSideEffects: z.array(z.string()),
  rank: z.number().int().positive(),
  rationale: z.string(),
});

// ── Types ────────────────────────────────────────────────────────────────────

export type Organism = z.infer<typeof OrganismSchema>;
export type SusceptibilityResult = z.infer<typeof SusceptibilityResultSchema>;
export type AntibiogramEntry = z.infer<typeof AntibiogramEntrySchema>;
export type ResistanceAlert = z.infer<typeof ResistanceAlertSchema>;
export type SpectrumRecommendation = z.infer<typeof SpectrumRecommendationSchema>;

// ── Constants ────────────────────────────────────────────────────────────────

const RESISTANCE_THRESHOLD_CRITICAL = 20; // >20% resistance = consider alternative
const RESISTANCE_THRESHOLD_WARNING = 10;
const TREND_WINDOW_MONTHS = 6;

const SPECTRUM_WIDTH_MAP: Record<string, 'narrow' | 'moderate' | 'broad' | 'extended'> = {
  'penicillin': 'narrow',
  'amoxicillin': 'narrow',
  'cephalexin': 'narrow',
  'nitrofurantoin': 'narrow',
  'trimethoprim-sulfamethoxazole': 'narrow',
  'amoxicillin-clavulanate': 'moderate',
  'ceftriaxone': 'moderate',
  'azithromycin': 'moderate',
  'ciprofloxacin': 'broad',
  'levofloxacin': 'broad',
  'piperacillin-tazobactam': 'broad',
  'meropenem': 'extended',
  'imipenem': 'extended',
  'vancomycin': 'extended',
};

// ── Functions ────────────────────────────────────────────────────────────────

/**
 * Generate a facility-level antibiogram from raw susceptibility results.
 * Groups results by organism, calculates percent susceptible per antibiotic,
 * and identifies resistance trends over the reporting period.
 */
export function generateAntibiogram(
  results: SusceptibilityResult[],
  organisms: Organism[],
  facilityId: string,
  periodStart: string,
  periodEnd: string,
): AntibiogramEntry[] {
  const organismMap = new Map(organisms.map(o => [o.id, o]));
  const grouped = new Map<string, SusceptibilityResult[]>();

  for (const result of results) {
    const organism = organismMap.get(result.organismId);
    if (!organism) continue;
    const key = organism.name;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(result);
  }

  const entries: AntibiogramEntry[] = [];

  for (const [organismName, orgResults] of grouped) {
    const antibioticGroups = new Map<string, SusceptibilityResult[]>();
    for (const r of orgResults) {
      if (!antibioticGroups.has(r.antibioticName)) antibioticGroups.set(r.antibioticName, []);
      antibioticGroups.get(r.antibioticName)!.push(r);
    }

    const susceptibilities = Array.from(antibioticGroups.entries()).map(([abName, abResults]) => {
      const tested = abResults.filter(r => r.interpretation !== 'not-tested');
      const susceptible = tested.filter(r => r.interpretation === 'susceptible');
      const percentSusceptible = tested.length > 0 ? (susceptible.length / tested.length) * 100 : 0;

      // Determine trend by comparing first-half vs second-half susceptibility
      const midpoint = new Date((new Date(periodStart).getTime() + new Date(periodEnd).getTime()) / 2);
      const firstHalf = tested.filter(r => new Date(r.testedAt) < midpoint);
      const secondHalf = tested.filter(r => new Date(r.testedAt) >= midpoint);

      let trend: 'improving' | 'stable' | 'declining' | 'critical' = 'stable';
      if (firstHalf.length >= 5 && secondHalf.length >= 5) {
        const firstRate = firstHalf.filter(r => r.interpretation === 'susceptible').length / firstHalf.length;
        const secondRate = secondHalf.filter(r => r.interpretation === 'susceptible').length / secondHalf.length;
        const delta = secondRate - firstRate;
        if (delta > 0.05) trend = 'improving';
        else if (delta < -0.1) trend = 'critical';
        else if (delta < -0.03) trend = 'declining';
      }

      return {
        antibioticName: abName,
        percentSusceptible: Math.round(percentSusceptible * 10) / 10,
        sampleSize: tested.length,
        trend,
      };
    });

    entries.push(
      AntibiogramEntrySchema.parse({
        organismName,
        totalIsolates: orgResults.length,
        antibioticSusceptibilities: susceptibilities,
        reportingPeriod: { start: periodStart, end: periodEnd },
        facilityId,
      }),
    );
  }

  return entries;
}

/**
 * Recommend narrowest-spectrum effective antibiotics for a given organism
 * based on local antibiogram data. Prioritizes narrow-spectrum agents with
 * high local susceptibility rates.
 */
export function recommendNarrowestSpectrum(
  organismName: string,
  antibiogram: AntibiogramEntry[],
  minSusceptibilityPercent = 80,
): SpectrumRecommendation[] {
  const entry = antibiogram.find(e => e.organismName.toLowerCase() === organismName.toLowerCase());
  if (!entry) return [];

  const candidates = entry.antibioticSusceptibilities
    .filter(a => a.percentSusceptible >= minSusceptibilityPercent)
    .map(a => ({
      antibioticName: a.antibioticName,
      spectrumWidth: SPECTRUM_WIDTH_MAP[a.antibioticName.toLowerCase()] || ('moderate' as const),
      localSusceptibilityPercent: a.percentSusceptible,
      route: 'oral' as const,
      renalAdjustmentNeeded: false,
      hepaticAdjustmentNeeded: false,
      commonSideEffects: [] as string[],
      rank: 0,
      rationale: '',
    }));

  // Score: narrower spectrum + higher susceptibility = better rank
  const spectrumScore: Record<string, number> = { narrow: 0, moderate: 1, broad: 2, extended: 3 };
  candidates.sort((a, b) => {
    const specDiff = spectrumScore[a.spectrumWidth] - spectrumScore[b.spectrumWidth];
    if (specDiff !== 0) return specDiff;
    return b.localSusceptibilityPercent - a.localSusceptibilityPercent;
  });

  return candidates.map((c, i) => {
    c.rank = i + 1;
    c.rationale = `Rank #${i + 1}: ${c.spectrumWidth}-spectrum agent with ${c.localSusceptibilityPercent}% local susceptibility`;
    return SpectrumRecommendationSchema.parse(c);
  });
}

/**
 * Detect emerging resistance threats by analyzing antibiogram trends.
 * Generates alerts when resistance rates cross critical thresholds
 * or show concerning upward trends.
 */
export function detectResistanceAlerts(
  currentAntibiogram: AntibiogramEntry[],
  previousAntibiogram: AntibiogramEntry[],
): ResistanceAlert[] {
  const alerts: ResistanceAlert[] = [];
  const now = new Date().toISOString();

  for (const current of currentAntibiogram) {
    const previous = previousAntibiogram.find(p => p.organismName === current.organismName);
    if (!previous) continue;

    for (const currentAbx of current.antibioticSusceptibilities) {
      const previousAbx = previous.antibioticSusceptibilities.find(
        p => p.antibioticName === currentAbx.antibioticName,
      );
      if (!previousAbx) continue;

      const currentResistance = 100 - currentAbx.percentSusceptible;
      const previousResistance = 100 - previousAbx.percentSusceptible;
      const change = currentResistance - previousResistance;

      if (currentResistance >= RESISTANCE_THRESHOLD_CRITICAL || change > 5) {
        const severity = currentResistance >= RESISTANCE_THRESHOLD_CRITICAL ? 'critical' : 'warning';
        alerts.push(
          ResistanceAlertSchema.parse({
            id: crypto.randomUUID(),
            severity,
            organismName: current.organismName,
            antibioticName: currentAbx.antibioticName,
            currentResistanceRate: Math.round(currentResistance * 10) / 10,
            previousResistanceRate: Math.round(previousResistance * 10) / 10,
            changePercent: Math.round(change * 10) / 10,
            message: `${current.organismName} resistance to ${currentAbx.antibioticName} is ${currentResistance.toFixed(1)}% (was ${previousResistance.toFixed(1)}%, ${change > 0 ? '+' : ''}${change.toFixed(1)}% change)`,
            recommendedActions: [
              severity === 'critical'
                ? `Consider removing ${currentAbx.antibioticName} from empiric therapy for ${current.organismName}`
                : `Monitor ${currentAbx.antibioticName} resistance trends for ${current.organismName} closely`,
              'Update facility antibiogram and distribute to prescribers',
              'Review recent prescribing patterns for potential stewardship intervention',
            ],
            detectedAt: now,
          }),
        );
      }
    }
  }

  return alerts.sort((a, b) => {
    const severityOrder = { critical: 0, warning: 1, info: 2 };
    return severityOrder[a.severity] - severityOrder[b.severity];
  });
}
