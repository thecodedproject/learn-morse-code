// Unlimited practice: exercises of the kinds the learner chooses, on the lessons they
// choose, for as long as they like.

import { allLessonRefs, lessonContext, LessonRef } from "../course"
import { EXERCISE_KINDS, ExerciseKind, Item } from "../course/types"
import { Exercise, makeExercise } from "./lesson_gen"
import { Progress } from "./progress"
import { seededRng, shuffle } from "./random"

export interface PracticeConfig {
  kinds: ExerciseKind[]
  lessonIds: string[]
}

const NEWEST_TO_OLDEST = 8 // how much likelier the newest lesson chosen is than the oldest
const NO_REPEAT = 3 // how many of the last items asked about aren't asked again yet, at most

// defaultPractice is every kind of exercise on every lesson completed, or on the first
// lesson if none has been
export function defaultPractice(progress: Progress): PracticeConfig {
  const ids = allLessonRefs().map(r => r.lesson.id)
  const completed = ids.filter(id => progress.lessons[id]?.completed)
  return { kinds: [...EXERCISE_KINDS], lessonIds: completed.length > 0 ? completed : ids.slice(0, 1) }
}

// practiceLessons are the lessons chosen, in the order they're taught
export function practiceLessons(config: PracticeConfig): LessonRef[] {
  return allLessonRefs().filter(r => config.lessonIds.includes(r.lesson.id))
}

// lessonWeights is how likely each of n lessons is to be asked about, oldest first. It
// grows exponentially, at a rate that always ends NEWEST_TO_OLDEST times where it began,
// so that however many are chosen the oldest still turn up.
export function lessonWeights(n: number): number[] {
  return Array.from({ length: n }, (_, i) => n == 1 ? 1 : NEWEST_TO_OLDEST ** (i / (n - 1)))
}

// createPractice returns a function giving one exercise after another, without end. The
// config must have at least one kind and one lesson.
export function createPractice(config: PracticeConfig, seed: number): () => Exercise {
  const rng = seededRng(seed)
  const lessons = practiceLessons(config)
  const context = lessonContext(lessons[lessons.length - 1])
  const weights = lessonWeights(lessons.length)
  // a lesson's items share its weight, so one with many items isn't favoured
  const pool = lessons.flatMap(({ lesson }, i) =>
    lesson.newItems.map(item => ({ item, weight: weights[i] / lesson.newItems.length })))
  // with few items, remembering too many would leave only one to ask about each time: a
  // fixed loop, whatever the weights. So at least half the others stay available.
  const others = new Set(pool.map(p => p.item.text)).size - 1
  const memory = others == 0 ? 0 : Math.min(NO_REPEAT, Math.max(1, Math.floor(others / 2)))

  let recent: string[] = []
  const nextItem = (): Item => {
    const choices = pool.filter(p => !recent.includes(p.item.text))
    let r = rng() * choices.reduce((sum, c) => sum + c.weight, 0)
    const { item } = choices.find(c => (r -= c.weight) < 0) ?? choices[choices.length - 1]
    recent = [item.text, ...recent].slice(0, memory)
    return item
  }

  // every kind comes up once before any comes up again
  let bag: ExerciseKind[] = []
  return () => {
    if (bag.length == 0) {
      bag = shuffle(config.kinds, rng)
    }
    return makeExercise(bag.pop()!, nextItem(), context, rng)
  }
}
