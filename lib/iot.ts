/** Pure constants for the Lab & IoT site. */

export const PROJECT_KINDS = [
  "IoT monitoring system (sensors + dashboard)",
  "Automation / remote control",
  "Custom PCB / electronics",
  "Robot or prototype",
  "Firmware for existing hardware",
  "School / lab equipment",
  "Other",
] as const;

export const PROJECT_BUDGETS = [
  "Under KES 50,000",
  "KES 50,000 – 150,000",
  "KES 150,000 – 500,000",
  "Over KES 500,000",
  "Not sure yet",
] as const;

export const PROJECT_TIMELINES = [
  "As soon as possible",
  "Within 1 month",
  "1 – 3 months",
  "3+ months",
  "Just exploring",
] as const;
