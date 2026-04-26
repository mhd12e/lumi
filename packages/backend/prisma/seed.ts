import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PROFILE_CONFIGS: Record<string, any> = {
  DYSLEXIA: {
    maxWordsPerSentence: 12, font: 'OpenDyslexic', fontSize: '18px', lineHeight: 1.8,
    letterSpacing: '0.05em', background: '#FBF0D9', textColor: '#1a1a1a', maxLineWidth: '60ch', audioEnabled: true,
  },
  ADHD: {
    chunkSize: 175, checkpointsEnabled: true, font: 'Inter', fontSize: '16px',
    progressBar: true, timerOption: true, streakTracking: true,
  },
  AUTISM: {
    flagIdioms: true, literalLanguage: true, explicitStructure: true, font: 'Inter',
    fontSize: '16px', mutedColors: true, predictableLayout: true, lessonPreview: true,
  },
  ESL: {
    simplifiedGrammar: true, bilingualGlossary: true, font: 'Noto Sans',
    fontSize: '16px', l1AudioEnabled: true, wordTranslation: true,
  },
  VISUAL: {
    minFontSize: '24px', maxFontSize: '48px', contrastRatio: 7, semanticHtml: true,
    screenReaderOptimized: true, keyboardNavigation: true, audioVersion: true,
  },
  HEARING: {
    transcriptionEnabled: true, visualFirst: true, closedCaptions: true,
    font: 'Inter', fontSize: '16px', iconGlossary: true,
  },
};

async function main() {
  // NOTE: Student PINs are now stored as bcrypt hashes. Any students created
  // before this change will have plaintext PINs and will need their PINs re-set
  // (e.g., via the teacher portal or a one-time migration script).
  console.log('Seeding learner profiles...\n');

  for (const [type, config] of Object.entries(PROFILE_CONFIGS)) {
    await prisma.learnerProfile.upsert({
      where: { type: type as any },
      create: { type: type as any, config },
      update: { config },
    });
    console.log(`  Profile: ${type}`);
  }

  console.log('\nSeed complete! 6 learner profiles ready.');
  console.log('\nTo set up the system, visit the teacher portal and create your admin account.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
