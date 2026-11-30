import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import bcrypt from "bcryptjs";
import { PrismaClient, type TaskType } from "@prisma/client";

const prisma = new PrismaClient();

function crc32(buffer: Buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return crc >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function patternPng(width: number, height: number, colors: Array<[number, number, number]>) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const color = colors[Math.floor(y / 24) % colors.length];
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const index = row + 1 + x * 3;
      raw[index] = color[0];
      raw[index + 1] = color[1];
      raw[index + 2] = color[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function simplePdf(text: string) {
  const safe = text.replace(/[()\\]/g, "");
  const content = `BT /F1 18 Tf 48 120 Td (${safe}) Tj ET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 240] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body));
    body += object;
  }
  const xrefAt = Buffer.byteLength(body);
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  body += xref;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(body);
}

function todayISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function storeFile(taskId: string, filename: string, bytes: Buffer) {
  const relative = path.posix.join("uploads", taskId, filename);
  const full = path.join(process.cwd(), "storage", relative);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes);
  return relative;
}

async function main() {
  await prisma.notification.deleteMany();
  await prisma.taskCompletion.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.user.deleteMany();
  await prisma.appSetting.deleteMany();
  await fs.rm(path.join(process.cwd(), "storage", "uploads"), { recursive: true, force: true });

  const password = await bcrypt.hash("Mother123!", 10);
  const childPassword = await bcrypt.hash("Child123!", 10);
  const mother = await prisma.user.create({
    data: { name: "Mum", email: "mother@learninghub.local", passwordHash: password, role: "MOTHER" },
  });
  const child = await prisma.user.create({
    data: { name: "Kiddo", email: "child@learninghub.local", passwordHash: childPassword, role: "CHILD" },
  });
  await prisma.appSetting.create({ data: { id: "app", childCanReopenTasks: false } });

  const names = [
    "Hindi Literature",
    "Hindi Grammar",
    "English Literature",
    "English Grammar",
    "EVS",
    "Maths",
    "Gujarati",
  ];
  const subjects = Object.fromEntries(
    await Promise.all(
      names.map(async (name, index) => {
        const subject = await prisma.subject.create({ data: { name, sortOrder: index + 1 } });
        return [name, subject] as const;
      }),
    ),
  );

  const today = todayISO();
  const samples: Array<{
    title: string;
    description: string;
    type: TaskType;
    subject: string;
    day: string;
    important: boolean;
    done?: boolean;
    images?: Array<{ name: string; colors: Array<[number, number, number]> }>;
    pdf?: string;
  }> = [
    {
      title: "Fractions practice",
      description: "Complete questions 1 to 8 in the workbook.\n\nShow your working for the word problems.\nAsk if a question feels tricky.",
      type: "HOMEWORK",
      subject: "Maths",
      day: today,
      important: true,
      images: [
        { name: "workbook-page.png", colors: [[56, 189, 248], [14, 165, 233], [255, 255, 255]] },
        { name: "number-line.png", colors: [[251, 191, 36], [245, 158, 11], [255, 247, 237]] },
      ],
      pdf: "Fraction tips",
    },
    {
      title: "Read the story together",
      description: "Read pages 12 to 15 aloud.\nUnderline two new words and write their meanings.",
      type: "CLASSWORK",
      subject: "English Literature",
      day: today,
      important: false,
    },
    {
      title: "Plant parts diagram",
      description: "Label the roots, stem, leaf, and flower.\nThis was finished yesterday.",
      type: "HOMEWORK",
      subject: "EVS",
      day: addDays(today, -1),
      important: false,
      done: true,
      images: [{ name: "plant.png", colors: [[52, 211, 153], [16, 185, 129], [236, 253, 245]] }],
    },
    {
      title: "Gujarati handwriting",
      description: "Copy the five sentences neatly in the notebook.",
      type: "HOMEWORK",
      subject: "Gujarati",
      day: addDays(today, -2),
      important: false,
    },
    {
      title: "Hindi poem revision",
      description: "Read the poem twice.\nBe ready to explain what it is about.",
      type: "CLASSWORK",
      subject: "Hindi Literature",
      day: addDays(today, 1),
      important: true,
    },
  ];

  for (const sample of samples) {
    const task = await prisma.task.create({
      data: {
        title: sample.title,
        description: sample.description,
        type: sample.type,
        subjectId: subjects[sample.subject].id,
        assignedDate: new Date(`${sample.day}T00:00:00.000Z`),
        isImportant: sample.important,
        createdById: mother.id,
      },
    });
    for (const image of sample.images ?? []) {
      const bytes = patternPng(640, 420, image.colors);
      const relative = await storeFile(task.id, image.name, bytes);
      await prisma.attachment.create({
        data: {
          taskId: task.id,
          filePath: relative,
          fileName: image.name,
          fileType: "image/png",
          kind: "IMAGE",
          sizeBytes: bytes.length,
        },
      });
    }
    if (sample.pdf) {
      const bytes = simplePdf(sample.pdf);
      const relative = await storeFile(task.id, "notes.pdf", bytes);
      await prisma.attachment.create({
        data: {
          taskId: task.id,
          filePath: relative,
          fileName: "notes.pdf",
          fileType: "application/pdf",
          kind: "PDF",
          sizeBytes: bytes.length,
        },
      });
    }
    if (sample.done) {
      await prisma.taskCompletion.create({
        data: {
          taskId: task.id,
          childId: child.id,
          isCompleted: true,
          completedAt: new Date(Date.now() - 1000 * 60 * 60 * 20),
        },
      });
      await prisma.notification.create({
        data: {
          userId: mother.id,
          taskId: task.id,
          type: "TASK_COMPLETED",
          title: "Task marked as completed",
          body: `${child.name} finished “${task.title}”`,
          readAt: null,
        },
      });
    } else if (sample.day === today || sample.important) {
      await prisma.notification.create({
        data: {
          userId: child.id,
          taskId: task.id,
          type: sample.important ? "IMPORTANT_TASK" : sample.type === "HOMEWORK" ? "HOMEWORK_ASSIGNED" : "CLASSWORK_ASSIGNED",
          title: sample.important ? "Important work added" : "New work assigned",
          body: task.title,
        },
      });
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
