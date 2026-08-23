<p align="center">
  <h1 align="center">Foundation AMR Guard</h1>
  <h3 align="center"><em>Antimicrobial resistance stewardship. AI-guided narrow-spectrum recommendations.<br>1.27 million people killed in 2019. 10 million projected by 2050.</em></h3>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg" alt="License"></a>
  <img src="https://img.shields.io/badge/cost-Free_Forever-green" alt="Free">
  <img src="https://img.shields.io/badge/status-Prototype-yellow" alt="Prototype">
  <img src="https://img.shields.io/badge/WHO_priority-Critical-ef4444" alt="WHO Critical Priority">
  <img src="https://img.shields.io/badge/antibiogram-AI_generated-f59e0b" alt="AI Antibiogram">
  <a href="https://mama.oliwoods.ai"><img src="https://img.shields.io/badge/Built_with-MAMA-8b5cf6" alt="Built with MAMA"></a>
  <a href="https://mama.oliwoods.ai/foundation"><img src="https://img.shields.io/badge/OliWoods-Foundation-10b981" alt="OliWoods Foundation"></a>
</p>

---

---

## Status / Honesty

This repository is a **prototype library** under the Mama Foundation (Scheme C). It is **not** production clinical software, **not** HIPAA certified, and **not** cleared for care delivery.

- Maturity: **Prototype**
- Portal path: [https://mama.oliwoods.ai/foundation/amr-guard](https://mama.oliwoods.ai/foundation/amr-guard)
- See [MAMA-MSTR#959](https://github.com/OliWoods-Org/MAMA-MSTR/issues/959)


> **Antimicrobial resistance directly killed 1.27 million people in 2019 — more than HIV/AIDS or malaria — and contributed to 4.95 million deaths. By 2050, it is projected to kill 10 million people per year, surpassing cancer as the world's leading cause of death.** The primary driver is inappropriate antibiotic prescribing: broad-spectrum drugs when narrow-spectrum would work, antibiotics for viral infections, incomplete courses, and agricultural overuse. **This library is the stewardship layer that clinicians are missing: AI-guided narrow-spectrum recommendations calibrated to local resistance patterns, real-time antibiogram generation from culture data, de-escalation decision support, and resistance trend surveillance.** Every unnecessary broad-spectrum prescription we prevent is a preserved treatment option for the next patient who needs it.

---

## Why This Exists

- **AMR is the silent pandemic.** 1.27M direct deaths in 2019 (Murray et al., 2022, *The Lancet*) with resistance rates accelerating. ESKAPE pathogens (*E. faecium, S. aureus, K. pneumoniae, A. baumannii, P. aeruginosa, Enterobacter*) are now resistant to last-resort antibiotics in some regions.
- **Inappropriate prescribing is the primary driver — and it's preventable.** 30% of outpatient antibiotic prescriptions in the U.S. are unnecessary (CDC, 2020). 50% of hospital antibiotic use is inappropriate. AI stewardship reduces unnecessary antibiotic use by 20-30% in clinical trials.
- **Local resistance patterns matter more than global guidelines.** An antibiotic that covers 95% of UTIs in Boston may cover only 60% in certain hospital settings. Local antibiograms are the gold standard — but most facilities don't have the expertise to generate and interpret them in real time.
- **De-escalation is the highest-leverage intervention.** Empiric broad-spectrum therapy is often appropriate at admission. The question is whether to de-escalate to narrow-spectrum once cultures return — and most prescribers don't. This library automates that decision.

---

## How It Works

```mermaid
flowchart TD
    A[Clinical Presentation\nInfection site + patient factors] --> B[Empiric Therapy Engine\nLocal antibiogram + guidelines]
    B --> C[Antibiotic Recommendation\nNarrow-spectrum preferred]
    C --> D[Culture & Sensitivity Returns]

    D --> E{De-escalation Assessment}
    E -->|Narrow-spectrum covers isolate| F[De-escalation Prompt\nSwitch recommendation + rationale]
    E -->|Resistance detected| G[Escalation Alert\nID consult trigger]
    E -->|Pending| H[Duration Check\nAppropriate course length]

    F --> I[Outcome Documentation\nDays of therapy tracking]
    G --> I
    H --> I

    I --> J[Antibiogram Update\nLocal resistance pattern learning]
    J --> K[Resistance Trend Report\nInstitutional + regional surveillance]
    K --> L[Prescriber Feedback\nIndividual and team-level metrics]
```

---

## Features & Modules

| Module | What It Does |
|--------|-------------|
| **empiric-recommender** | Evidence-based empiric antibiotic recommendations by infection site (UTI, pneumonia, SSTI, bacteremia, meningitis) and patient risk factors. Incorporates local antibiogram data. Always prefers narrow-spectrum |
| **antibiogram-generator** | Generates cumulative antibiograms from culture/sensitivity data following CLSI M39 methodology. Calculates susceptibility rates by organism-drug pair, unit, and time period. Real-time antibiogram updates |
| **de-escalation-engine** | Evaluates culture results against initial therapy. Generates de-escalation recommendations when narrower-spectrum coverage is adequate. Calculates days-of-therapy savings |
| **duration-calculator** | Evidence-based antibiotic duration recommendations by diagnosis. Flags courses that are longer than guidelines recommend. Supports Shorter Is Better (SIB) trial data |
| **resistance-tracker** | Longitudinal tracking of resistance rates by pathogen, drug, and clinical unit. Flags emerging resistance trends before they become endemic. Generates NHSN reporting data |
| **id-consult-trigger** | Rules-based identification of cases warranting infectious disease consultation: MDR organisms, treatment failure, complex pharmacokinetics, immunocompromised hosts |
| **pk-pd-optimizer** | Pharmacokinetic/pharmacodynamic dosing optimization for renally dosed antibiotics (vancomycin, aminoglycosides). AUC-guided vancomycin dosing calculator |
| **allergy-navigator** | Cross-reactivity risk assessment for reported penicillin allergies (90% are not true allergies). Generates allergy evaluation pathways and alternative recommendations |
| **agricultural-interface** | Veterinary and agricultural antibiotic use tracking for One Health implementation. Links human resistance patterns to local agricultural antibiotic use data |
| **prescriber-report** | Individual and unit-level prescribing reports. Days of therapy per 1,000 patient days. Broad-spectrum antibiotic rates. Comparative benchmarking |

---

## How It Works — Technical

This is a **TypeScript algorithm library** designed for integration into EMR systems, pharmacy information systems, and standalone stewardship platforms.

```typescript
import {
  getEmpiricRecommendation,    // Site + risk factors → antibiotic + rationale
  generateAntibiogram,          // Culture data → susceptibility rates (CLSI M39)
  assessDeEscalation,           // Culture result → de-escalation prompt
  calculateDuration,            // Diagnosis → evidence-based course length
  optimizePKPD,                 // Vancomycin AUC / aminoglycoside dosing
  navigatePenicillinAllergy,    // Cross-reactivity risk + skin test protocol
  generatePrescribingReport,    // Days-of-therapy metrics + benchmarks
} from "foundation-amr-guard";
```

**EMR integration patterns:**
```
Culture Result → De-escalation Engine → Alert → Prescriber Action
Admission Order → Empiric Recommender → Order Set → Duration Check
Local Data → Antibiogram Generator → Updated Recommendations
```

- FHIR R4 compatible data models for EMR integration
- HL7 interface for culture/sensitivity data ingestion
- NHSN antibiotic use and resistance module data export format
- Antibiogram generation follows CLSI M39 methodology

---

## Research Backing

> Murray, C. J. L., et al. (2022). "Global burden of bacterial antimicrobial resistance in 2019: a systematic analysis." *The Lancet, 399*(10325), 629–655. — The landmark study establishing 1.27M direct AMR deaths and 4.95M associated deaths in 2019, using data from 204 countries.

> O'Neill, J. (2016). *Tackling Drug-Resistant Infections Globally: Final Report and Recommendations.* — The foundational AMR Review projecting 10M annual deaths by 2050 if action is not taken. Established the economic framework for stewardship investment.

> CDC (2019). *Antibiotic Resistance Threats in the United States.* — 2.8M antibiotic-resistant infections and 35,000 deaths annually in the U.S. alone. ESKAPE pathogens designated urgent/serious threat tier.

> Meeker, D., et al. (2016). "Effect of Behavioral Interventions on Inappropriate Antibiotic Prescribing Among Primary Care Practices." *JAMA, 315*(6), 562–570. — Behavioral stewardship interventions reduced inappropriate antibiotic prescribing by 16-23% in primary care settings.

> Rybak, M. J., et al. (2020). "Therapeutic Monitoring of Vancomycin for Serious Methicillin-Resistant Staphylococcus aureus Infections." *American Journal of Health-System Pharmacy.* — AUC-guided vancomycin monitoring reduces nephrotoxicity by 50% vs. trough-only monitoring. This library's PK/PD module implements this protocol.

---

## Quick Start

```bash
git clone https://github.com/OliWoods-Org/foundation-amr-guard.git
cd foundation-amr-guard
npm install
npm run build
npm test
```

## Tech Stack

- **Runtime:** Node.js + TypeScript
- **Validation:** Zod schemas
- **Database:** Supabase (PostgreSQL) — local antibiogram data + culture results
- **AI:** Claude API for resistance trend analysis and clinical narrative generation
- **EMR integration:** FHIR R4 data models + HL7 v2 culture result parsing
- **Reporting:** NHSN antibiotic use module compatible data export

---

## Related Projects

| Project | Description |
|---------|-------------|
| [mama-drug-discovery](https://github.com/OliWoods-Org/mama-drug-discovery) | Discovering the next-generation antibiotics we'll need when resistance overtakes our current arsenal |
| [foundation-rare-dx](https://github.com/OliWoods-Org/foundation-rare-dx) | Complex infections often mimic rare diseases — shared diagnostic reasoning infrastructure |
| [mama-ai-clinic](https://github.com/OliWoods-Org/mama-ai-clinic) | Offline stewardship for resource-limited settings where AMR rates are highest |
| [foundation-rx-access](https://github.com/OliWoods-Org/foundation-rx-access) | Access to appropriate antibiotics in low-resource settings |

---

## Contributing

AMR is a One Health problem — it requires human medicine, veterinary medicine, agriculture, and public health working together. We need:

- **Infectious disease physicians and pharmacists** — Validate empiric recommendations and de-escalation criteria
- **Microbiologists** — Review antibiogram generation methodology (CLSI M39 compliance)
- **Hospital epidemiologists** — Resistance surveillance and NHSN reporting integration
- **Agricultural/veterinary experts** — One Health data integration and agricultural stewardship

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## License

AGPL-3.0. Free forever. An [OliWoods Foundation](https://github.com/OliWoods-Org) project.

> *"Antibiotics are a commons. Every course of antibiotics depletes the commons slightly. Every unnecessary course depletes it for no reason at all."*

---

<p align="center">
  <strong>Built by the <a href="https://oliwoods.ai">OliWoods Foundation</a></strong><br>
  <em>Free forever. Open source. Because the antibiotics we waste today are the deaths we cause tomorrow.</em>
</p>
