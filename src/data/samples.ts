export const SUBJECT_OPTIONS = [
  'Biology',
  'Physics',
  'Chemistry',
  'Mathematics',
  'Computer Science',
  'Economics',
  'History',
  'Literature',
  'Psychology',
  'General Studies',
] as const;

export const QUIZ_SAMPLES: Array<{ label: string; subject: string; text: string }> = [
  {
    label: 'Cellular Respiration',
    subject: 'Biology',
    text: `Cellular respiration is the metabolic pathway cells use to convert biochemical energy from nutrients like glucose into adenosine triphosphate (ATP). It consists of three main stages:
1. Glycolysis (cytosol): One 6-carbon glucose molecule is split into two 3-carbon pyruvate molecules, producing a net gain of 2 ATP and 2 NADH without requiring oxygen.
2. Citric Acid / Krebs Cycle (mitochondrial matrix): Acetyl-CoA enters the cycle, releasing CO2 as a waste product and generating 2 ATP, 6 NADH, and 2 FADH2 per glucose.
3. Oxidative Phosphorylation (inner mitochondrial membrane): NADH and FADH2 donate electrons to the electron transport chain (ETC), pumping H+ ions across the membrane to create a proton gradient. ATP synthase uses chemiosmosis to produce roughly 28-32 ATP, with oxygen acting as the final electron acceptor to form water.`,
  },
  {
    label: 'Monetary Policy',
    subject: 'Economics',
    text: `Central banks conduct monetary policy to manage inflation, stabilize employment, and maintain financial stability. Expansionary monetary policy lowers policy interest rates or purchases government bonds via open market operations to increase the money supply, stimulate borrowing, and shift aggregate demand rightward. Contractionary monetary policy raises interest rates or sells bonds to cool down an overheating economy and curb inflation. The liquidity trap occurs when nominal interest rates approach the zero lower bound and households hoard cash rather than spend or invest.`,
  },
  {
    label: 'Graph Traversal (BFS & DFS)',
    subject: 'Computer Science',
    text: `Breadth-First Search (BFS) and Depth-First Search (DFS) are fundamental graph traversal algorithms with O(V + E) time complexity using adjacency lists. BFS explores vertices layer by layer using a FIFO queue, guaranteeing the shortest path in unweighted graphs. DFS explores as deep as possible along each branch before backtracking using recursion or a stack, making it ideal for topological sorting, cycle detection, and finding strongly connected components.`,
  },
];

export const NOTES_SAMPLES: Array<{ label: string; subject: string; notes: string }> = [
  {
    label: 'Thermodynamics Laws',
    subject: 'Physics',
    notes: `Thermodynamics Lecture 4 - Energy, Entropy & Heat Engines
- Zeroth law: thermal equilibrium is transitive; if A=B and B=C in temp then A=C. Basis for thermometers.
- First law: conservation of energy. dU = Q - W (change in internal energy = heat added to system minus work done BY system). Watch sign conventions! In chemistry sometimes dU = Q + W (work done ON system).
- Isothermal process (constant T): for ideal gas dU = 0 so Q = W. Adiabatic process (no heat exchange Q=0): dU = -W, gas cools when expanding adiabatically.
- Second law: entropy of an isolated system never decreases (dS >= 0). Heat cannot spontaneously flow from colder body to hotter body without external work (Clausius). No heat engine can convert 100% of absorbed heat into work in a cycle (Kelvin-Planck).
- Carnot efficiency: e_max = 1 - (T_cold / T_hot), temperatures MUST be in Kelvin! Real engines always have lower efficiency due to friction and irreversible heat flow.
- Third law: as T approaches 0 Kelvin, entropy of a perfect crystal approaches zero; absolute zero cannot be reached in finite steps.`,
  },
  {
    label: 'Neural Backpropagation',
    subject: 'Computer Science',
    notes: `Deep Learning Notes: Backpropagation & Gradient Descent
- Forward pass: input x moves layer by layer: z^(l) = W^(l) a^(l-1) + b^(l), then activation a^(l) = sigma(z^(l)). Common activations: ReLU max(0,z), sigmoid, tanh, softmax for multi-class output.
- Loss function L(y_hat, y) measures prediction error (MSE for regression, cross-entropy for classification).
- Backpropagation applies the multivariable chain rule backwards from output layer to input layer to compute dL/dW and dL/db efficiently in one backward sweep rather than recomputing per weight.
- Vanishing gradient problem: sigmoid/tanh derivatives are <= 0.25 or <= 1, so multiplying many small derivatives across deep layers shrinks gradients near zero, stalling early layers. ReLU helps because derivative is 1 for z > 0 (though ReLU can "die" if z <= 0 always).
- Weight update: W := W - eta * dL/dW where eta is learning rate. Too high causes divergence/oscillation; too low converges slowly. Adam optimizer adapts per-parameter learning rates using momentum and RMSProp.`,
  },
  {
    label: 'French Revolution Causes',
    subject: 'History',
    notes: `HIST 202 - Origins of the French Revolution (1789)
- Three Estates social structure: 1st Estate (Clergy, ~1% pop, owned ~10% land, exempt from most taxes), 2nd Estate (Nobility, ~2% pop, held top government/military posts, feudal dues), 3rd Estate (everyone else ~97%, peasants, urban workers sans-culottes, and educated bourgeoisie who lacked political power despite paying heavy taille/tithe/gabelle taxes).
- Fiscal crisis: Debt from Seven Years' War and French financial/military support for the American Revolution pushed France near bankruptcy by 1787.
- Harvest failures in 1788 caused severe bread shortages and skyrocketing food prices (up to 80% of a worker's income spent on bread).
- Enlightenment ideas: Rousseau (general will, popular sovereignty), Montesquieu (separation of powers), Voltaire (critique of church/absolutism) gave the bourgeoisie a political vocabulary.
- Trigger: King Louis XVI called the Estates-General in May 1789 for the first time since 1614. Voting by Estate (1 vote per estate) outvoted the 3rd Estate 2-1, leading them to break away, form the National Assembly, and swear the Tennis Court Oath.`,
  },
];

export const TUTOR_PROMPTS: Record<string, string[]> = {
  Biology: [
    'Why is ATP called the energy currency of the cell rather than glucose?',
    'Explain the difference between mitosis and meiosis in terms of genetic variation.',
    'How does competitive inhibition differ from non-competitive enzyme inhibition?',
  ],
  Physics: [
    'Why must temperatures be converted to Kelvin in the Carnot efficiency equation?',
    'Walk me through solving a projectile motion problem launched at an angle.',
    'What is the physical difference between electric potential and electric potential energy?',
  ],
  Mathematics: [
    'Give an intuitive explanation of what an eigenvalue and eigenvector represent.',
    'When should I use integration by parts versus u-substitution?',
    'Explain Bayes’ theorem with a concrete medical testing example.',
  ],
  'Computer Science': [
    'Explain why hash tables achieve O(1) average lookup and when they degrade to O(n).',
    'How does dynamic programming differ from greedy algorithms?',
    'Walk me through how TCP’s three-way handshake establishes a reliable connection.',
  ],
  Economics: [
    'Explain the difference between a shift in the demand curve and movement along it.',
    'How does comparative advantage differ from absolute advantage?',
    'Why can expansionary fiscal policy cause crowding out of private investment?',
  ],
  Chemistry: [
    'How do I predict molecular geometry using VSEPR theory?',
    'Explain Le Chatelier’s principle when pressure or temperature changes.',
    'What is the difference between a strong acid and a concentrated acid?',
  ],
};

export function getTutorPromptsForSubject(subject: string): string[] {
  return (
    TUTOR_PROMPTS[subject] ?? [
      `What are the foundational concepts I must master first in ${subject}?`,
      `Walk me through a classic exam-style problem in ${subject}.`,
      `What are the most common misconceptions students have in ${subject}?`,
    ]
  );
}
