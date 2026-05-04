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
};

async function seedProfiles() {
  console.log('Seeding learner profiles...');
  for (const [type, config] of Object.entries(PROFILE_CONFIGS)) {
    await prisma.learnerProfile.upsert({
      where: { type: type as any },
      create: { type: type as any, config },
      update: { config },
    });
    console.log(`  [OK] Profile: ${type}`);
  }
}

async function main() {
  await seedProfiles();
  console.log('\nSeed complete. Register an admin via the teacher portal to start.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
