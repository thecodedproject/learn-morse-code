import { allLessonRefs } from "../course"
import { EXERCISE_KINDS } from "../course/types"
import { createPractice, defaultPractice, lessonWeights, PracticeConfig } from "./practice"
import { EMPTY_PROGRESS } from "./progress"

const ALL_IDS = allLessonRefs().map(r => r.lesson.id)

function draw(config: PracticeConfig, n: number, seed = 1) {
  const next = createPractice(config, seed)
  return Array.from({ length: n }, () => next())
}

describe("defaultPractice", () => {
  it("starts with the first lesson when none is completed", () => {
    expect(defaultPractice(EMPTY_PROGRESS)).toEqual({ kinds: [...EXERCISE_KINDS], lessonIds: ["c1l1"] })
  })

  it("has the completed lessons, without tests", () => {
    const done = { best: 1, completed: true }
    const lessons = { c2l1: done, c1l2: done, c1t: done, c1l3: { best: 0.5, completed: false } }
    expect(defaultPractice({ lessons, days: {} }).lessonIds).toEqual(["c1l2", "c2l1"])
  })
})

describe("lessonWeights", () => {
  it("grows by a constant factor to 8 times the first", () => {
    const w = lessonWeights(4)
    expect(w[0]).toBeCloseTo(1)
    expect(w[1]).toBeCloseTo(2)
    expect(w[2]).toBeCloseTo(4)
    expect(w[3]).toBeCloseTo(8)
  })

  it("copes with a single lesson", () => {
    expect(lessonWeights(1)).toEqual([1])
  })
})

describe("createPractice", () => {
  it("asks about every lesson, and the newest most", () => {
    // three lessons with no items in common, chosen out of order
    const exercises = draw({ kinds: ["tap"], lessonIds: ["c1l4", "c1l2", "c1l3"] }, 6000)
    const count = (letters: string) => exercises.filter(e => letters.includes(e.item.text)).length
    const [oldest, middle, newest] = [count("AN"), count("IM"), count("SO")]
    expect(oldest + middle + newest).toBe(6000)
    expect(oldest).toBeGreaterThan(0)
    expect(middle).toBeGreaterThan(oldest)
    expect(newest).toBeGreaterThan(middle)
  })

  it("reaches everything when the whole course is chosen, and favours the end", () => {
    const exercises = draw({ kinds: ["tap"], lessonIds: ALL_IDS }, 20000)
    const asked = new Set(exercises.map(e => e.item.text))
    for (const ref of allLessonRefs()) {
      for (const item of ref.lesson.newItems) {
        expect(asked).toContain(item.text)
      }
    }
    // the last lesson's items are in no other, so its share is its weight
    const lastLesson = allLessonRefs().find(r => r.lesson.id == "c6l6")!.lesson
    const texts = lastLesson.newItems.map(i => i.text)
    const share = exercises.filter(e => texts.includes(e.item.text)).length / 20000
    const weights = lessonWeights(ALL_IDS.length)
    expect(share / (weights[weights.length - 1] / weights.reduce((a, b) => a + b))).toBeCloseTo(1, 0)
    expect(share).toBeGreaterThan(1.5 / ALL_IDS.length)
  })

  it("still favours the newest, and doesn't loop, with only a few items", () => {
    const asked = draw({ kinds: ["tap"], lessonIds: ["c1l1", "c1l2"] }, 4000).map(e => e.item.text)
    const newest = asked.filter(t => "AN".includes(t)).length
    expect(newest / asked.length).toBeGreaterThan(0.75)
    expect(newest).toBeLessThan(asked.length)
    for (const lessonIds of [["c1l1", "c1l2"], ["c5l6"], ["c6l1"]]) {
      const texts = draw({ kinds: ["tap"], lessonIds }, 200).map(e => e.item.text)
      for (const period of [2, 3, 4]) {
        expect(texts.slice(period).every((t, i) => t == texts[i])).toBe(false)
      }
    }
  })

  it("uses only the kinds chosen, evenly", () => {
    const exercises = draw({ kinds: ["tap", "listenText"], lessonIds: ["c1l1"] }, 100)
    expect(exercises.filter(e => e.kind == "tap").length).toBe(50)
    expect(exercises.filter(e => e.kind == "listenText").length).toBe(50)
  })

  it("never asks the same thing twice running", () => {
    for (const lessonIds of [["c1l1"], ["c1l1", "c1l5"], ALL_IDS]) {
      const exercises = draw({ kinds: [...EXERCISE_KINDS], lessonIds }, 500)
      exercises.slice(1).forEach((e, i) => expect(e.item.text).not.toBe(exercises[i].item.text))
    }
  })

  it("offers the right tiles and some wrong ones, for every lesson and kind", () => {
    for (const id of ALL_IDS) {
      for (const kind of EXERCISE_KINDS) {
        for (const ex of draw({ kinds: [kind], lessonIds: [id] }, 40)) {
          if (kind == "listenReadText" || kind == "listenText" || kind == "tap") {
            expect(ex.tiles).toEqual([])
            continue
          }
          const spare = ex.tiles.map(t => t.label)
          for (const a of ex.answer) {
            expect(spare).toContain(a)
            spare.splice(spare.indexOf(a), 1)
          }
          expect(spare.length).toBeGreaterThanOrEqual(1)
        }
      }
    }
  })
})
