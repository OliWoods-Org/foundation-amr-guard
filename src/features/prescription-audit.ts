/**
 * Prescription Audit Engine
 *
 * Audits antibiotic prescriptions for appropriateness, duration, de-escalation
 * opportunities, and compliance with stewardship guidelines. Flags unnecessary
 * or prolonged courses and suggests interventions.
 *
 * @module prescription-audit
 * @license GPL-3.0
 * @author OliWoods Foundation
 */

import { z } from 'zod';

// ── Schemas ──────────────────────────────────────────────────────────────────

export const PrescriptionSchema = z.object({
  id: z.string().uuid(),
  patientId: z.string(),
  prescriberId: z.string(),
  antibioticName: z.string(),
  dose: z.string(),
  route: z.enum(['oral', 'iv', 'im', 'topical', 'inhaled']),
  frequency: z.string(),
  indication: z.string(),
  diagnosisCode: z.string().optional(),
  startDate: z.string().datetime(),
  plannedEndDate: z.string().datetime().optional(),
  actualEndDate: z.string().datetime().optional(),
  cultureOrdered: z.boolean(),
  cultureResult: z.enum(['pending', 'positive', 'negative', 'not-ordered']).default('not-ordered'),
  priorAuthorization: z.boolean().default(false),
  spectrumCategory: z.enum(['narrow', 'moderate', 'broad', 'extended']),
});

export const AuditFindingSchema = z.object({
  id: z.string().uuid(),
  prescriptionId: z.string().uuid(),
  findingType: z.enum([
    'unnecessary-prescription',
    'excessive-duration',
    'no-culture-ordered',
    'broad-spectrum-without-justification',
    'iv-to-oral-opportunity',
    'de-escalation-opportunity',
    'duplicate-coverage',
    'allergy-conflict',
    'dose-adjustment-needed',
    'missing-indication',
  ]),
  severity: z.enum(['critical', 'major', 'minor', 'informational']),
  description: z.string(),
  recommendation: z.string(),
  evidenceBasis: z.string(),
  autoResolvable: z.boolean(),
  createdAt: z.string().datetime(),
});

export const AuditReportSchema = z.object({
  id: z.string().uuid(),
  facilityId: z.string(),
  reportingPeriod: z.object({
    start: z.string().datetime(),
    end: z.string().datetime(),
  }),
  totalPrescriptionsAudited: z.number().int().nonnegative(),
  findings: z.array(AuditFindingSchema),
  metrics: z.object({
    unnecessaryRate: z.number().min(0).max(100),
    broadSpectrumRate: z.number().min(0).max(100),
    averageDurationDays: z.number().nonnegative(),
    cultureOrderRate: z.number().min(0).max(100),
    deEscalationRate: z.number().min(0).max(100),
    ivToOralConversionRate: z.number().min(0).max(100),
  }),
  generatedAt: z.string().datetime(),
});

export const StewardshipGuidelineSchema = z.object({
  condition: z.string(),
  recommendedDurationDays: z.object({
    min: z.number().int().positive(),
    max: z.number().int().positive(),
  }),
  firstLineAgents: z.array(z.string()),
  requiresCulture: z.boolean(),
  ivToOralCriteria: z.string().optional(),
  notes: z.string().optional(),
});

// ── Types ────────────────────────────────────────────────────────────────────

export type Prescription = z.infer<typeof PrescriptionSchema>;
export type AuditFinding = z.infer<typeof AuditFindingSchema>;
export type AuditReport = z.infer<typeof AuditReportSchema>;
export type StewardshipGuideline = z.infer<typeof StewardshipGuidelineSchema>;

// ── Default Guidelines ───────────────────────────────────────────────────────

const DEFAULT_GUIDELINES: StewardshipGuideline[] = [
  {
    condition: 'uncomplicated-uti',
    recommendedDurationDays: { min: 3, max: 5 },
    firstLineAgents: ['nitrofurantoin', 'trimethoprim-sulfamethoxazole'],
    requiresCulture: false,
    notes: 'Avoid fluoroquinolones for uncomplicated UTI',
  },
  {
    condition: 'community-acquired-pneumonia',
    recommendedDurationDays: { min: 5, max: 7 },
    firstLineAgents: ['amoxicillin', 'doxycycline', 'azithromycin'],
    requiresCulture: true,
    ivToOralCriteria: 'Afebrile 24h, tolerating oral intake, improving clinically',
  },
  {
    condition: 'cellulitis',
    recommendedDurationDays: { min: 5, max: 7 },
    firstLineAgents: ['cephalexin', 'dicloxacillin'],
    requiresCulture: false,
  },
  {
    condition: 'acute-bronchitis',
    recommendedDurationDays: { min: 0, max: 0 },
    firstLineAgents: [],
    requiresCulture: false,
    notes: 'Antibiotics NOT recommended for acute bronchitis in otherwise healthy adults',
  },
  {
    condition: 'acute-sinusitis',
    recommendedDurationDays: { min: 5, max: 7 },
    firstLineAgents: ['amoxicillin', 'amoxicillin-clavulanate'],
    requiresCulture: false,
    notes: 'Watchful waiting for 7-10 days is preferred for mild cases',
  },
  {
    condition: 'skin-abscess',
    recommendedDurationDays: { min: 0, max: 0 },
    firstLineAgents: [],
    requiresCulture: true,
    notes: 'Incision and drainage alone is sufficient for uncomplicated abscesses',
  },
];

// ── Functions ────────────────────────────────────────────────────────────────

/**
 * Audit a single prescription against stewardship guidelines.
 * Returns an array of findings for the prescription.
 */
export function auditPrescription(
  prescription: Prescription,
  guidelines: StewardshipGuideline[] = DEFAULT_GUIDELINES,
): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const now = new Date().toISOString();

  // Match indication to guideline
  const guideline = guidelines.find(g =>
    prescription.indication.toLowerCase().includes(g.condition.replace(/-/g, ' ')) ||
    g.condition.includes(prescription.indication.toLowerCase().replace(/\s/g, '-')),
  );

  // Check: Missing indication
  if (!prescription.indication || prescription.indication.trim() === '') {
    findings.push(AuditFindingSchema.parse({
      id: crypto.randomUUID(),
      prescriptionId: prescription.id,
      findingType: 'missing-indication',
      severity: 'major',
      description: 'No indication documented for antibiotic prescription',
      recommendation: 'Document clinical indication. Antibiotics without documented indication should be reviewed within 48 hours.',
      evidenceBasis: 'Joint Commission Antimicrobial Stewardship Standard MM.09.01.01',
      autoResolvable: false,
      createdAt: now,
    }));
  }

  // Check: Unnecessary prescription (condition doesn't need antibiotics)
  if (guideline && guideline.recommendedDurationDays.max === 0) {
    findings.push(AuditFindingSchema.parse({
      id: crypto.randomUUID(),
      prescriptionId: prescription.id,
      findingType: 'unnecessary-prescription',
      severity: 'critical',
      description: `Antibiotics generally not recommended for ${guideline.condition.replace(/-/g, ' ')}. ${guideline.notes || ''}`,
      recommendation: 'Consider discontinuing antibiotic therapy. Provide patient education on expected recovery timeline.',
      evidenceBasis: 'IDSA Guidelines, CDC Core Elements of Antibiotic Stewardship',
      autoResolvable: false,
      createdAt: now,
    }));
  }

  // Check: Excessive duration
  if (guideline && guideline.recommendedDurationDays.max > 0 && prescription.plannedEndDate) {
    const startMs = new Date(prescription.startDate).getTime();
    const endMs = new Date(prescription.plannedEndDate).getTime();
    const durationDays = Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24));

    if (durationDays > guideline.recommendedDurationDays.max) {
      findings.push(AuditFindingSchema.parse({
        id: crypto.randomUUID(),
        prescriptionId: prescription.id,
        findingType: 'excessive-duration',
        severity: 'major',
        description: `Planned duration (${durationDays} days) exceeds recommended maximum (${guideline.recommendedDurationDays.max} days) for ${guideline.condition.replace(/-/g, ' ')}`,
        recommendation: `Consider reducing course to ${guideline.recommendedDurationDays.min}-${guideline.recommendedDurationDays.max} days per guidelines.`,
        evidenceBasis: 'Shorter antibiotic courses are equally effective and reduce resistance selection pressure (Llewelyn et al., BMJ 2017)',
        autoResolvable: false,
        createdAt: now,
      }));
    }
  }

  // Check: No culture ordered when required
  if (guideline && guideline.requiresCulture && !prescription.cultureOrdered) {
    findings.push(AuditFindingSchema.parse({
      id: crypto.randomUUID(),
      prescriptionId: prescription.id,
      findingType: 'no-culture-ordered',
      severity: 'major',
      description: `Culture recommended before starting antibiotics for ${guideline.condition.replace(/-/g, ' ')} but none ordered`,
      recommendation: 'Order appropriate cultures to guide de-escalation. Empiric therapy should be narrowed once susceptibilities are available.',
      evidenceBasis: 'CDC Core Elements: Tracking, Reporting, Education',
      autoResolvable: false,
      createdAt: now,
    }));
  }

  // Check: Broad-spectrum without justification
  if (
    (prescription.spectrumCategory === 'broad' || prescription.spectrumCategory === 'extended') &&
    !prescription.priorAuthorization
  ) {
    const isFirstLine = guideline?.firstLineAgents.some(
      a => a.toLowerCase() === prescription.antibioticName.toLowerCase(),
    );
    if (!isFirstLine) {
      findings.push(AuditFindingSchema.parse({
        id: crypto.randomUUID(),
        prescriptionId: prescription.id,
        findingType: 'broad-spectrum-without-justification',
        severity: 'major',
        description: `${prescription.antibioticName} is a ${prescription.spectrumCategory}-spectrum agent used without prior authorization or documented justification`,
        recommendation: guideline
          ? `Consider switching to first-line agent: ${guideline.firstLineAgents.join(' or ')}`
          : 'Document clinical justification for broad-spectrum therapy or de-escalate based on culture results',
        evidenceBasis: 'IDSA/SHEA: Restricted antibiotics should require prospective audit and feedback',
        autoResolvable: false,
        createdAt: now,
      }));
    }
  }

  // Check: IV-to-oral conversion opportunity
  if (prescription.route === 'iv' && guideline?.ivToOralCriteria) {
    findings.push(AuditFindingSchema.parse({
      id: crypto.randomUUID(),
      prescriptionId: prescription.id,
      findingType: 'iv-to-oral-opportunity',
      severity: 'minor',
      description: `Patient on IV ${prescription.antibioticName} — oral conversion may be possible`,
      recommendation: `Assess for IV-to-oral switch criteria: ${guideline.ivToOralCriteria}`,
      evidenceBasis: 'Early IV-to-oral switch reduces line infections, LOS, and cost (OPAT guidelines)',
      autoResolvable: false,
      createdAt: now,
    }));
  }

  return findings;
}

/**
 * Generate a facility-level audit report across all prescriptions in a period.
 */
export function generateAuditReport(
  prescriptions: Prescription[],
  facilityId: string,
  periodStart: string,
  periodEnd: string,
  guidelines: StewardshipGuideline[] = DEFAULT_GUIDELINES,
): AuditReport {
  const allFindings: AuditFinding[] = [];

  for (const rx of prescriptions) {
    const findings = auditPrescription(rx, guidelines);
    allFindings.push(...findings);
  }

  const total = prescriptions.length;
  const unnecessaryCount = allFindings.filter(f => f.findingType === 'unnecessary-prescription').length;
  const broadCount = prescriptions.filter(p => p.spectrumCategory === 'broad' || p.spectrumCategory === 'extended').length;
  const cultureOrderedCount = prescriptions.filter(p => p.cultureOrdered).length;
  const ivCount = prescriptions.filter(p => p.route === 'iv').length;
  const ivToOralFindings = allFindings.filter(f => f.findingType === 'iv-to-oral-opportunity').length;

  const durations = prescriptions
    .filter(p => p.plannedEndDate)
    .map(p => {
      const start = new Date(p.startDate).getTime();
      const end = new Date(p.plannedEndDate!).getTime();
      return (end - start) / (1000 * 60 * 60 * 24);
    });
  const avgDuration = durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;

  return AuditReportSchema.parse({
    id: crypto.randomUUID(),
    facilityId,
    reportingPeriod: { start: periodStart, end: periodEnd },
    totalPrescriptionsAudited: total,
    findings: allFindings,
    metrics: {
      unnecessaryRate: total > 0 ? Math.round((unnecessaryCount / total) * 1000) / 10 : 0,
      broadSpectrumRate: total > 0 ? Math.round((broadCount / total) * 1000) / 10 : 0,
      averageDurationDays: Math.round(avgDuration * 10) / 10,
      cultureOrderRate: total > 0 ? Math.round((cultureOrderedCount / total) * 1000) / 10 : 0,
      deEscalationRate: 0, // Requires longitudinal tracking
      ivToOralConversionRate: ivCount > 0 ? Math.round((ivToOralFindings / ivCount) * 1000) / 10 : 0,
    },
    generatedAt: new Date().toISOString(),
  });
}

/**
 * Identify de-escalation opportunities from culture results.
 * When cultures show susceptibility to narrower agents, flag for step-down.
 */
export function identifyDeEscalationOpportunities(
  prescriptions: Prescription[],
  susceptibilityData: Array<{ patientId: string; organismName: string; susceptibleTo: string[]; spectrumWidth: string }>,
): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const now = new Date().toISOString();

  for (const rx of prescriptions) {
    if (rx.spectrumCategory !== 'broad' && rx.spectrumCategory !== 'extended') continue;
    if (rx.cultureResult !== 'positive') continue;

    const patientSusc = susceptibilityData.filter(s => s.patientId === rx.patientId);
    for (const susc of patientSusc) {
      const narrowerOptions = susc.susceptibleTo.filter(abx => {
        const width = SPECTRUM_WIDTH_MAP[abx.toLowerCase()];
        return width === 'narrow' || width === 'moderate';
      });

      if (narrowerOptions.length > 0) {
        findings.push(AuditFindingSchema.parse({
          id: crypto.randomUUID(),
          prescriptionId: rx.id,
          findingType: 'de-escalation-opportunity',
          severity: 'major',
          description: `${susc.organismName} is susceptible to narrower-spectrum agents: ${narrowerOptions.join(', ')}. Current therapy: ${rx.antibioticName} (${rx.spectrumCategory}-spectrum).`,
          recommendation: `De-escalate from ${rx.antibioticName} to ${narrowerOptions[0]} based on culture susceptibilities.`,
          evidenceBasis: 'De-escalation reduces collateral damage (C. difficile, resistance selection) without worsening outcomes (Tabah et al., Intensive Care Med 2020)',
          autoResolvable: false,
          createdAt: now,
        }));
      }
    }
  }

  return findings;
}

const SPECTRUM_WIDTH_MAP: Record<string, string> = {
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
};
