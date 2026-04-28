import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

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

interface DemoDoc {
  filename: string;
  category: 'ASSESSMENT' | 'IEP' | 'MEDICAL' | 'BEHAVIORAL' | 'WORK_SAMPLE' | 'OTHER';
  text: string;
}

interface DemoStudent {
  firstName: string;
  lastName: string;
  pin: string;
  profile: 'DYSLEXIA' | 'ADHD' | null;
  teacherNotes: string;
  documents: DemoDoc[];
}

const DEMO_STUDENTS: DemoStudent[] = [
  {
    firstName: 'Sara',
    lastName: 'Al-Marzouqi',
    pin: '1234',
    profile: 'DYSLEXIA',
    teacherNotes:
      'Sara responds well to lessons broken into 3 mini-quests with small wins. She loses focus with abstract analogies - keep examples concrete (cooking, sports). Reads slowly but understands deeply. Loves football.',
    documents: [
      {
        filename: 'sara-assessment-q3-2025.txt',
        category: 'ASSESSMENT',
        text:
          'Educational assessment summary (FAKE DEMO DATA). Reading fluency below grade level. Phonological processing scores in the 25th percentile. Comprehension when read aloud is at grade level. Recommends OpenDyslexic font, audio narration, and short sentences (max 12 words). Strengths: spatial reasoning, oral storytelling.',
      },
      {
        filename: 'sara-iep-2026.txt',
        category: 'IEP',
        text:
          'Individualized Education Program (FAKE DEMO DATA). Annual goals: increase reading fluency from 60 to 80 wpm; expand sight-vocabulary by 200 words. Accommodations: extended time on written tasks, audiobooks, OpenDyslexic font, no penalty for spelling on subject tests. Behavioral notes: highly motivated when topics relate to football.',
      },
    ],
  },
  {
    firstName: 'Maya',
    lastName: 'Patel',
    pin: '1234',
    profile: 'DYSLEXIA',
    teacherNotes:
      'Maya is a strong oral communicator who freezes at long blocks of text. Best results when each paragraph is 2-3 short sentences and key terms have a syllable-broken glossary. Loves animals - analogies about pets land well.',
    documents: [
      {
        filename: 'maya-screener-2026.txt',
        category: 'ASSESSMENT',
        text:
          'Dyslexia screener results (FAKE DEMO DATA). Below-average decoding, average vocabulary, above-average listening comprehension. Recommend visual chunking and audio support.',
      },
    ],
  },
  {
    firstName: 'Ahmad',
    lastName: 'Khalid',
    pin: '1234',
    profile: 'ADHD',
    teacherNotes:
      'Ahmad does best with a visible 5-minute timer and one task at a time. Works in 3-minute bursts. Frustrated by passages longer than ~150 words without a checkpoint. Loves sports analogies (especially basketball and football).',
    documents: [
      {
        filename: 'ahmad-behavior-log-feb-2026.txt',
        category: 'BEHAVIORAL',
        text:
          'Behavior log (FAKE DEMO DATA). Ahmad sustains attention for ~3 minutes before drifting. Re-engages instantly with a clear "what next" prompt. Excels at retrieval-style multiple-choice checkpoints. Negative trigger: open-ended essay prompts > 5 minutes.',
      },
    ],
  },
  {
    firstName: 'Layla',
    lastName: 'Hassan',
    pin: '1234',
    profile: 'ADHD',
    teacherNotes:
      'Layla focuses best when given a 5-minute Pomodoro timer and visible progress bar. Highly visual learner. Bulleted lists work better than prose. Avoids cluttered pages.',
    documents: [],
  },
  {
    firstName: 'Omar',
    lastName: 'Saeed',
    pin: '1234',
    profile: null,
    teacherNotes:
      'Omar is on grade level overall but slightly behind in writing. Enjoys sports analogies. No formal accommodations.',
    documents: [],
  },
  {
    firstName: 'Noura',
    lastName: 'Bin Sulayem',
    pin: '1234',
    profile: null,
    teacherNotes:
      'Noura is meeting expectations. Curious learner, asks clarifying questions. Best with concrete examples first, abstraction second.',
    documents: [],
  },
];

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

async function seedDemoStudents() {
  const school = await prisma.school.findFirst();
  if (!school) {
    console.log('\nNo school yet - register an admin via the teacher portal, then re-run seed to populate demo students.');
    return;
  }

  const teacher =
    (await prisma.user.findFirst({ where: { schoolId: school.id, role: 'TEACHER' } })) ||
    (await prisma.user.findFirst({ where: { schoolId: school.id } }));
  if (!teacher) {
    console.log(`\nSchool "${school.name}" has no users - skipping student seed.`);
    return;
  }

  // Find or create the demo class
  let demoClass = await prisma.class.findFirst({
    where: { schoolId: school.id, name: 'Demo Grade 5 Science', teacherId: teacher.id },
  });
  if (!demoClass) {
    demoClass = await prisma.class.create({
      data: {
        schoolId: school.id,
        teacherId: teacher.id,
        name: 'Demo Grade 5 Science',
        grade: 'Grade 5',
        subject: 'Science',
      },
    });
    console.log(`  [OK] Class: ${demoClass.name}`);
  } else {
    console.log(`  • Class already exists: ${demoClass.name}`);
  }

  const profileMap = new Map(
    (await prisma.learnerProfile.findMany()).map((p) => [p.type, p.id]),
  );

  for (const ds of DEMO_STUDENTS) {
    const code = `${school.code}-DEMO-${ds.firstName.toUpperCase().slice(0, 4)}`;
    let student = await prisma.student.findUnique({ where: { studentCode: code } });
    if (!student) {
      student = await prisma.student.create({
        data: {
          schoolId: school.id,
          studentCode: code,
          pin: await bcrypt.hash(ds.pin, 10),
          firstName: ds.firstName,
          lastName: ds.lastName,
          l1Language: 'en',
          teacherNotes: ds.teacherNotes,
        },
      });
      console.log(`  [OK] Student: ${student.firstName} ${student.lastName} (${code})`);
    } else {
      // Update notes (so re-seeds refresh content)
      student = await prisma.student.update({
        where: { id: student.id },
        data: { teacherNotes: ds.teacherNotes },
      });
      console.log(`  • Student already exists: ${student.firstName} ${student.lastName}`);
    }

    // Enroll in class
    await prisma.classStudent
      .upsert({
        where: { studentId_classId: { studentId: student.id, classId: demoClass.id } },
        create: { studentId: student.id, classId: demoClass.id },
        update: {},
      })
      .catch(() => {});

    // Profile assignment
    if (ds.profile) {
      const pid = profileMap.get(ds.profile);
      if (pid) {
        await prisma.studentProfile.upsert({
          where: { studentId_profileId: { studentId: student.id, profileId: pid } },
          create: { studentId: student.id, profileId: pid, overrides: {} },
          update: {},
        });
      }
    }

    // Documents - store extractedText only (no MinIO file). originalFileUrl points
    // at a sentinel path that wouldn't actually serve. The LLM only consumes extractedText.
    for (const doc of ds.documents) {
      const exists = await prisma.studentDocument.findFirst({
        where: { studentId: student.id, filename: doc.filename },
      });
      if (exists) continue;
      await prisma.studentDocument.create({
        data: {
          studentId: student.id,
          uploadedById: teacher.id,
          originalFileUrl: `seeded/${student.id}/${doc.filename}`,
          filename: doc.filename,
          mimeType: 'text/plain',
          fileSize: Buffer.byteLength(doc.text, 'utf8'),
          category: doc.category as any,
          extractionStatus: 'COMPLETED',
          extractedText: { title: doc.filename, sections: [{ heading: '', paragraphs: [doc.text], lists: [], images: [] }] } as any,
        },
      });
    }
  }
}

async function main() {
  await seedProfiles();
  console.log('\nSeeding demo content (student notes + documents)...');
  await seedDemoStudents();
  console.log('\nSeed complete!');
  console.log('Demo student PINs are all 1234. Login codes are <SCHOOL_CODE>-DEMO-<FIRSTNAME>.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
