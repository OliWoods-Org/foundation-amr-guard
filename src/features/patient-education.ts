/**
 * Patient Education Engine
 *
 * Generates culturally sensitive, reading-level-appropriate patient education
 * materials explaining why antibiotics were or weren't prescribed, proper
 * antibiotic use, and resistance awareness.
 *
 * @module patient-education
 * @license GPL-3.0
 * @author OliWoods Foundation
 */

import { z } from 'zod';

// ── Schemas ──────────────────────────────────────────────────────────────────

export const PatientProfileSchema = z.object({
  id: z.string(),
  preferredLanguage: z.string().default('en'),
  readingLevel: z.enum(['elementary', 'middle-school', 'high-school', 'college']).default('middle-school'),
  age: z.number().int().positive().optional(),
  condition: z.string(),
  antibioticPrescribed: z.boolean(),
  antibioticName: z.string().optional(),
  allergies: z.array(z.string()).default([]),
});

export const EducationContentSchema = z.object({
  id: z.string().uuid(),
  patientId: z.string(),
  contentType: z.enum([
    'why-no-antibiotic',
    'proper-antibiotic-use',
    'resistance-awareness',
    'side-effect-guidance',
    'when-to-return',
    'self-care-instructions',
  ]),
  title: z.string(),
  body: z.string(),
  readingLevel: z.enum(['elementary', 'middle-school', 'high-school', 'college']),
  language: z.string(),
  keyPoints: z.array(z.string()),
  warningSignals: z.array(z.string()),
  generatedAt: z.string().datetime(),
});

export const EducationTemplateSchema = z.object({
  id: z.string(),
  condition: z.string(),
  contentType: z.string(),
  templates: z.record(z.enum(['elementary', 'middle-school', 'high-school', 'college']), z.object({
    title: z.string(),
    body: z.string(),
    keyPoints: z.array(z.string()),
    warningSignals: z.array(z.string()),
  })),
});

export const EducationMetricsSchema = z.object({
  totalGenerated: z.number().int().nonnegative(),
  byContentType: z.record(z.string(), z.number().int().nonnegative()),
  byReadingLevel: z.record(z.string(), z.number().int().nonnegative()),
  byLanguage: z.record(z.string(), z.number().int().nonnegative()),
  averageReadabilityScore: z.number().min(0).max(100),
  period: z.object({
    start: z.string().datetime(),
    end: z.string().datetime(),
  }),
});

// ── Types ────────────────────────────────────────────────────────────────────

export type PatientProfile = z.infer<typeof PatientProfileSchema>;
export type EducationContent = z.infer<typeof EducationContentSchema>;
export type EducationTemplate = z.infer<typeof EducationTemplateSchema>;
export type EducationMetrics = z.infer<typeof EducationMetricsSchema>;

// ── Content Templates ────────────────────────────────────────────────────────

const VIRAL_ILLNESS_NO_ANTIBIOTIC: Record<string, { title: string; body: string; keyPoints: string[]; warningSignals: string[] }> = {
  'elementary': {
    title: 'Why You Don\'t Need Antibiotic Medicine Right Now',
    body: 'Your body is fighting a germ called a virus. Antibiotics are special medicines that only work against a different kind of germ called bacteria. Taking antibiotics when you have a virus won\'t help you get better and could make you feel worse. Your body is strong and can fight this virus on its own! Rest, drink lots of water, and you\'ll feel better soon.',
    keyPoints: [
      'Antibiotics fight bacteria, not viruses',
      'Your body can fight this virus on its own',
      'Rest and drink water to help your body heal',
      'Taking the wrong medicine can make you feel worse',
    ],
    warningSignals: [
      'Fever that gets higher after 3 days',
      'Having trouble breathing',
      'Not being able to drink fluids',
    ],
  },
  'middle-school': {
    title: 'Understanding Why Antibiotics Weren\'t Prescribed',
    body: 'Your illness is caused by a virus, and antibiotics only work against bacterial infections. Using antibiotics when they\'re not needed can cause side effects like diarrhea and stomach upset, and it contributes to antibiotic resistance — which means antibiotics may not work when you really need them in the future. Your immune system is well-equipped to handle this viral infection. Focus on rest, fluids, and over-the-counter symptom relief.',
    keyPoints: [
      'Antibiotics target bacteria — they cannot kill viruses',
      'Unnecessary antibiotics cause side effects and resistance',
      'Your immune system will clear this infection',
      'Over-the-counter medicines can help manage symptoms',
    ],
    warningSignals: [
      'Fever above 103F (39.4C) or fever lasting more than 3 days',
      'Difficulty breathing or chest pain',
      'Symptoms that significantly worsen after initially improving',
      'Inability to keep fluids down for 24 hours',
    ],
  },
  'high-school': {
    title: 'Why Antibiotics Are Not Appropriate for Your Condition',
    body: 'Your diagnosis indicates a viral infection. Antibiotics are designed to target bacterial cell structures and metabolic pathways — they have no mechanism of action against viruses. Prescribing antibiotics unnecessarily contributes to antimicrobial resistance (AMR), which the WHO identifies as one of the top 10 global public health threats. AMR causes 1.27 million deaths annually. By not taking unnecessary antibiotics, you\'re helping preserve these critical medicines for when they\'re truly needed.',
    keyPoints: [
      'Antibiotics target bacterial-specific structures — they are biologically incapable of treating viruses',
      'Antimicrobial resistance (AMR) kills 1.27 million people per year globally',
      '30-50% of antibiotic prescriptions are estimated to be unnecessary',
      'Unnecessary use disrupts your gut microbiome and can cause C. difficile infection',
    ],
    warningSignals: [
      'Persistent fever >103F (39.4C) or new fever after initial improvement (may indicate secondary bacterial infection)',
      'Dyspnea, productive cough with purulent sputum, or pleuritic chest pain',
      'Symptoms worsening after 7-10 days or biphasic illness pattern',
      'Signs of dehydration: dark urine, dizziness, rapid heart rate',
    ],
  },
  'college': {
    title: 'Clinical Rationale: Antibiotic Therapy Not Indicated',
    body: 'Based on clinical assessment, your presentation is consistent with a viral etiology. Antibiotics exert their therapeutic effect through disruption of bacterial cell wall synthesis, protein synthesis, nucleic acid replication, or metabolic pathways — none of which are applicable to viral pathogens. The inappropriate use of antibiotics drives selection pressure for resistant organisms, contributes to Clostridioides difficile infection risk, and disrupts commensal microbiota. Current evidence demonstrates that 30-50% of outpatient antibiotic prescriptions are unnecessary (CDC, 2023). Antimicrobial resistance is projected to cause 10 million deaths annually by 2050 if current trends continue (O\'Neill Report).',
    keyPoints: [
      'Viral pathogens lack the cellular targets that antibiotics act upon',
      'AMR attributable mortality: 1.27M/year (Lancet, 2022); projected 10M/year by 2050',
      'Unnecessary antibiotic exposure increases CDI risk 7-10x',
      'Antibiotic stewardship is a Joint Commission requirement and CDC core element',
    ],
    warningSignals: [
      'Clinical deterioration or new systemic inflammatory response criteria',
      'Development of focal findings suggesting bacterial superinfection',
      'Failure to improve within expected viral illness timeline',
      'Immunocompromised status or significant comorbidities warranting reassessment',
    ],
  },
};

// ── Functions ────────────────────────────────────────────────────────────────

/**
 * Generate patient education content tailored to the patient's reading level,
 * condition, and whether antibiotics were prescribed.
 */
export function generateEducationContent(patient: PatientProfile): EducationContent[] {
  const contents: EducationContent[] = [];
  const now = new Date().toISOString();

  if (!patient.antibioticPrescribed) {
    // Generate "why no antibiotic" content
    const template = VIRAL_ILLNESS_NO_ANTIBIOTIC[patient.readingLevel] || VIRAL_ILLNESS_NO_ANTIBIOTIC['middle-school'];
    contents.push(EducationContentSchema.parse({
      id: crypto.randomUUID(),
      patientId: patient.id,
      contentType: 'why-no-antibiotic',
      title: template.title,
      body: template.body,
      readingLevel: patient.readingLevel,
      language: patient.preferredLanguage,
      keyPoints: template.keyPoints,
      warningSignals: template.warningSignals,
      generatedAt: now,
    }));

    // Add self-care instructions
    contents.push(EducationContentSchema.parse({
      id: crypto.randomUUID(),
      patientId: patient.id,
      contentType: 'self-care-instructions',
      title: 'Taking Care of Yourself at Home',
      body: generateSelfCareContent(patient.condition, patient.readingLevel),
      readingLevel: patient.readingLevel,
      language: patient.preferredLanguage,
      keyPoints: [
        'Rest as much as possible',
        'Drink plenty of fluids — water, broth, electrolyte drinks',
        'Use over-the-counter medicines for fever and pain as directed',
        'Wash your hands frequently to prevent spreading illness',
      ],
      warningSignals: ['Symptoms worsen significantly', 'New symptoms develop', 'You are unable to keep fluids down'],
      generatedAt: now,
    }));
  } else {
    // Generate proper-use and side-effect guidance for prescribed antibiotics
    contents.push(EducationContentSchema.parse({
      id: crypto.randomUUID(),
      patientId: patient.id,
      contentType: 'proper-antibiotic-use',
      title: `How to Take Your ${patient.antibioticName || 'Antibiotic'} Correctly`,
      body: generateProperUseContent(patient.antibioticName || 'antibiotic', patient.readingLevel),
      readingLevel: patient.readingLevel,
      language: patient.preferredLanguage,
      keyPoints: [
        'Take every dose as prescribed — do not skip doses',
        'Complete the full course even if you feel better',
        'Take at the same time each day for best results',
        'Do not share your antibiotics with anyone else',
      ],
      warningSignals: [
        'Severe allergic reaction: rash, swelling, difficulty breathing — call 911',
        'Severe diarrhea (may indicate C. difficile infection)',
        'Symptoms not improving after 48-72 hours of treatment',
      ],
      generatedAt: now,
    }));

    // Resistance awareness
    contents.push(EducationContentSchema.parse({
      id: crypto.randomUUID(),
      patientId: patient.id,
      contentType: 'resistance-awareness',
      title: 'Protecting Antibiotics for the Future',
      body: generateResistanceAwareness(patient.readingLevel),
      readingLevel: patient.readingLevel,
      language: patient.preferredLanguage,
      keyPoints: [
        'Antibiotic resistance is one of the biggest health threats worldwide',
        'Only take antibiotics when prescribed by a healthcare provider',
        'Never use leftover antibiotics from a previous illness',
        'Completing your full course helps prevent resistant bacteria',
      ],
      warningSignals: [],
      generatedAt: now,
    }));
  }

  return contents;
}

/**
 * Calculate Flesch-Kincaid readability score for generated content.
 * Returns a score where lower = easier to read.
 */
export function calculateReadabilityScore(text: string): number {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const syllables = words.reduce((total, word) => total + countSyllables(word), 0);

  if (sentences.length === 0 || words.length === 0) return 0;

  const avgSentenceLength = words.length / sentences.length;
  const avgSyllablesPerWord = syllables / words.length;

  // Flesch-Kincaid Grade Level
  const gradeLevel = 0.39 * avgSentenceLength + 11.8 * avgSyllablesPerWord - 15.59;
  return Math.max(0, Math.min(20, Math.round(gradeLevel * 10) / 10));
}

/**
 * Generate education metrics for a set of content items.
 */
export function aggregateEducationMetrics(
  contents: EducationContent[],
  periodStart: string,
  periodEnd: string,
): EducationMetrics {
  const byContentType: Record<string, number> = {};
  const byReadingLevel: Record<string, number> = {};
  const byLanguage: Record<string, number> = {};
  let totalReadability = 0;

  for (const content of contents) {
    byContentType[content.contentType] = (byContentType[content.contentType] || 0) + 1;
    byReadingLevel[content.readingLevel] = (byReadingLevel[content.readingLevel] || 0) + 1;
    byLanguage[content.language] = (byLanguage[content.language] || 0) + 1;
    totalReadability += calculateReadabilityScore(content.body);
  }

  return EducationMetricsSchema.parse({
    totalGenerated: contents.length,
    byContentType,
    byReadingLevel,
    byLanguage,
    averageReadabilityScore: contents.length > 0 ? Math.round((totalReadability / contents.length) * 10) / 10 : 0,
    period: { start: periodStart, end: periodEnd },
  });
}

// ── Helper Functions ─────────────────────────────────────────────────────────

function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, '');
  if (word.length <= 2) return 1;
  const vowelGroups = word.match(/[aeiouy]+/g);
  let count = vowelGroups ? vowelGroups.length : 1;
  if (word.endsWith('e') && count > 1) count--;
  if (word.endsWith('le') && word.length > 2 && !/[aeiouy]/.test(word[word.length - 3])) count++;
  return Math.max(1, count);
}

function generateSelfCareContent(condition: string, readingLevel: string): string {
  const baseContent = `Most viral illnesses like ${condition || 'yours'} improve on their own within 7-10 days. `;
  if (readingLevel === 'elementary') {
    return baseContent + 'Rest a lot, drink water and juice, and ask a grown-up to help you take medicine for fever or pain.';
  }
  return baseContent + 'Focus on hydration (water, clear broth, electrolyte solutions), adequate rest, and symptom management with acetaminophen or ibuprofen as directed. Honey (for those over 1 year) can help with cough. Saline nasal irrigation may relieve congestion.';
}

function generateProperUseContent(antibioticName: string, readingLevel: string): string {
  if (readingLevel === 'elementary') {
    return `Your doctor gave you medicine called ${antibioticName} to fight the germs making you sick. Take it exactly when your parent or caregiver tells you to. Don't stop taking it even when you feel better — the medicine needs to finish its job of getting rid of all the germs.`;
  }
  return `You have been prescribed ${antibioticName} for a bacterial infection. Take each dose at the prescribed time, with or without food as directed. Complete the entire course — stopping early, even if symptoms resolve, allows surviving bacteria to develop resistance. Store at room temperature unless otherwise directed. Contact your provider if you experience severe side effects.`;
}

function generateResistanceAwareness(readingLevel: string): string {
  if (readingLevel === 'elementary') {
    return 'Germs can learn to fight back against medicine. When we use antibiotic medicine too much or in the wrong way, the germs get stronger and the medicine stops working. That\'s why it\'s important to only take antibiotics when your doctor says you really need them.';
  }
  return 'Antibiotic resistance occurs when bacteria evolve to survive antibiotic exposure. This is accelerated by unnecessary prescriptions, incomplete courses, and agricultural overuse. Resistant infections are harder to treat, require stronger medications, and can be fatal. The WHO estimates AMR will cause 10 million deaths per year by 2050 without intervention. You can help by only using antibiotics when prescribed, completing full courses, and never sharing or saving antibiotics.';
}
