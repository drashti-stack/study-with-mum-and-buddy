"use client";

import { useState } from "react";
import { ReadAloud } from "@/components/ui/ReadAloud";

type Surprise =
  | { kind: "sticker"; emoji: string; name: string }
  | { kind: "joke"; question: string; answer: string }
  | { kind: "fact"; fact: string };

const STICKERS: Surprise[] = [
  { kind: "sticker", emoji: "🦁", name: "Brave Lion" },
  { kind: "sticker", emoji: "🚀", name: "Rocket Star" },
  { kind: "sticker", emoji: "🐢", name: "Steady Turtle" },
  { kind: "sticker", emoji: "🦉", name: "Wise Owl" },
  { kind: "sticker", emoji: "🌈", name: "Rainbow Maker" },
  { kind: "sticker", emoji: "🐬", name: "Happy Dolphin" },
  { kind: "sticker", emoji: "🦖", name: "Dino Champion" },
  { kind: "sticker", emoji: "⚽", name: "Goal Scorer" },
  { kind: "sticker", emoji: "🐝", name: "Busy Bee" },
  { kind: "sticker", emoji: "🦄", name: "Magic Unicorn" },
  { kind: "sticker", emoji: "🐘", name: "Super Memory Elephant" },
  { kind: "sticker", emoji: "🎨", name: "Little Artist" },
  { kind: "sticker", emoji: "🌻", name: "Sunshine Flower" },
  { kind: "sticker", emoji: "🐼", name: "Calm Panda" },
  { kind: "sticker", emoji: "🦊", name: "Clever Fox" },
  { kind: "sticker", emoji: "🏆", name: "Trophy Winner" },
  { kind: "sticker", emoji: "🐙", name: "Octo Helper" },
  { kind: "sticker", emoji: "🦚", name: "Proud Peacock" },
];

const JOKES: Surprise[] = [
  { kind: "joke", question: "Why did the maths book look sad?", answer: "It had too many problems!" },
  { kind: "joke", question: "What do you call a bear with no teeth?", answer: "A gummy bear!" },
  { kind: "joke", question: "Why can't a bicycle stand up by itself?", answer: "Because it's two tired!" },
  { kind: "joke", question: "What has hands but can't clap?", answer: "A clock!" },
  { kind: "joke", question: "What do you call a sleeping dinosaur?", answer: "A dino-snore!" },
  { kind: "joke", question: "What did one pencil say to the other?", answer: "You're looking sharp!" },
  { kind: "joke", question: "Why did the cookie go to the doctor?", answer: "It was feeling crummy!" },
  { kind: "joke", question: "What kind of tree fits in your hand?", answer: "A palm tree!" },
  { kind: "joke", question: "Why are fish so clever?", answer: "Because they live in schools!" },
  { kind: "joke", question: "Why did the banana go to the doctor?", answer: "It wasn't peeling well!" },
  { kind: "joke", question: "What did the zero say to the eight?", answer: "Nice belt!" },
  { kind: "joke", question: "How do you make an octopus laugh?", answer: "With ten-tickles!" },
  { kind: "joke", question: "What is a cat's favourite colour?", answer: "Purr-ple!" },
  { kind: "joke", question: "Why don't eggs tell jokes?", answer: "They would crack each other up!" },
  { kind: "joke", question: "What do elves learn in school?", answer: "The elf-abet!" },
  { kind: "joke", question: "Why was the computer cold?", answer: "It left its Windows open!" },
];

const FACTS: Surprise[] = [
  { kind: "fact", fact: "An octopus has three hearts." },
  { kind: "fact", fact: "Bananas are berries, but strawberries are not!" },
  { kind: "fact", fact: "Butterflies taste their food with their feet." },
  { kind: "fact", fact: "Sea otters hold hands while they sleep so they don't float apart." },
  { kind: "fact", fact: "A day on Venus is longer than a whole year on Venus." },
  { kind: "fact", fact: "The peacock is the national bird of India." },
  { kind: "fact", fact: "More than a million Earths could fit inside the Sun." },
  { kind: "fact", fact: "Sunlight takes about 8 minutes to travel to Earth." },
  { kind: "fact", fact: "Owls can turn their heads about three-quarters of the way around." },
  { kind: "fact", fact: "Elephants are the only mammals that can't jump." },
  { kind: "fact", fact: "Honeybees do a little dance to tell their friends where the flowers are." },
  { kind: "fact", fact: "The blue whale is the biggest animal that has ever lived, even bigger than dinosaurs." },
  { kind: "fact", fact: "Your heart beats about 100,000 times every day." },
  { kind: "fact", fact: "A group of flamingos is called a flamboyance." },
  { kind: "fact", fact: "Cheetahs are the fastest animals on land." },
  { kind: "fact", fact: "Sea stars have no brain at all." },
];

const ALL = [STICKERS, JOKES, FACTS];

/** The same surprise all day, a different one tomorrow. */
function surpriseFor(date: string): Surprise {
  let hash = 0;
  for (const char of date) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const list = ALL[hash % ALL.length];
  return list[Math.floor(hash / ALL.length) % list.length];
}

const openedKey = (date: string) => `daily-surprise-opened-${date}`;

export function DailySurprise({ date, name }: { date: string; name: string }) {
  const surprise = surpriseFor(date);
  // Shown only after the day's work has loaded in the browser, so localStorage is there.
  const [opened, setOpened] = useState(() => typeof window !== "undefined" && localStorage.getItem(openedKey(date)) === "1");
  const [answer, setAnswer] = useState(false);

  function open() {
    localStorage.setItem(openedKey(date), "1");
    setOpened(true);
  }

  if (!opened) {
    return (
      <button
        type="button"
        onClick={open}
        className="mx-auto mt-5 flex flex-col items-center gap-1 rounded-[2rem] bg-white/80 px-6 py-4 font-extrabold text-[#8a3f8f] shadow-sm transition hover:scale-105 dark:bg-[#352c52] dark:text-[#c7b8f5]"
      >
        <span className="animate-bounce text-6xl" aria-hidden>
          🎁
        </span>
        Tap to open today&apos;s surprise!
      </button>
    );
  }

  return (
    <div className="mx-auto mt-5 max-w-md rounded-[2rem] bg-white/85 p-5 text-[#3c4454] shadow-sm dark:bg-[#352c52] dark:text-[#f4efe6]">
      {surprise.kind === "sticker" ? (
        <>
          <p className="text-sm font-extrabold uppercase tracking-wide text-[#8a3f8f] dark:text-[#c7b8f5]">Today&apos;s sticker</p>
          <p className="mt-2 text-7xl" aria-hidden>
            {surprise.emoji}
          </p>
          <p className="mt-2 text-2xl font-extrabold">{surprise.name}</p>
          <p className="mt-1 font-bold text-[#5c6574] dark:text-[#d5deea]">This one is just for you, {name}!</p>
        </>
      ) : null}
      {surprise.kind === "joke" ? (
        <>
          <p className="text-sm font-extrabold uppercase tracking-wide text-[#8a3f8f] dark:text-[#c7b8f5]">😄 Joke of the day</p>
          <p className="mt-2 text-2xl font-extrabold leading-snug">{surprise.question}</p>
          {answer ? (
            <p className="mt-3 text-2xl font-extrabold text-[#3d6b24] dark:text-[#9be07a]">{surprise.answer}</p>
          ) : (
            <button type="button" onClick={() => setAnswer(true)} className="mt-3 rounded-full bg-[#ece4ff] px-5 py-2 font-extrabold text-[#5b3f9a] dark:bg-[#4a3d70] dark:text-[#e3d9ff]">
              Show the answer
            </button>
          )}
          <ReadAloud text={answer ? `${surprise.question} ${surprise.answer}` : surprise.question} label="Hear it" className="mt-3" />
        </>
      ) : null}
      {surprise.kind === "fact" ? (
        <>
          <p className="text-sm font-extrabold uppercase tracking-wide text-[#8a3f8f] dark:text-[#c7b8f5]">💡 Fun fact</p>
          <p className="mt-2 text-2xl font-extrabold leading-snug">{surprise.fact}</p>
          <ReadAloud text={surprise.fact} label="Hear it" className="mt-3" />
        </>
      ) : null}
    </div>
  );
}
