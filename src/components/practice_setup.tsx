import { useState } from "react"
import { allLessonRefs, CHAPTERS } from "../course"
import { EXERCISE_KINDS, ExerciseKind } from "../course/types"
import { displayText } from "../lib/morse"
import { PracticeConfig } from "../lib/practice"
import { Progress } from "../lib/progress"
import { go } from "./use_route"
import "./practice.css"

interface Props {
  initial: PracticeConfig
  progress: Progress
  onStart: (config: PracticeConfig) => void
}

const KIND_LABELS: Record<ExerciseKind, [string, string]> = {
  listenReadTiles: ["Listen and read", "Hear and see the code, pick the answer from tiles"],
  writeTiles: ["Write", "Build the code from tiles of dots and dashes"],
  listenTiles: ["Listen only", "Hear the code, pick the answer from tiles"],
  listenReadText: ["Listen and read, typed", "Hear and see the code, type the answer"],
  listenText: ["Listen only, typed", "Hear the code, type the answer"],
  tap: ["Tap", "Key the code in yourself"],
}

const ALL_LESSON_IDS = allLessonRefs().map(r => r.lesson.id)

function toggled<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter(v => v != value) : [...list, value]
}

// PracticeSetup chooses the kinds of exercise and the lessons for unlimited practice
export function PracticeSetup({ initial, progress, onStart }: Props): JSX.Element {
  const [kinds, setKinds] = useState(initial.kinds)
  const [lessonIds, setLessonIds] = useState(initial.lessonIds)

  const missing = kinds.length == 0
    ? "Choose at least one type of exercise."
    : lessonIds.length == 0 ? "Choose at least one lesson." : undefined

  return (
    <div className="practiceSetup">
      <button type="button" className="backLink" onClick={() => go({ screen: "home" })}>← All chapters</button>
      <h1>Practice</h1>
      <p className="practiceSetupText">Questions keep coming until you finish. Later lessons come up more often.</p>

      <section aria-labelledby="practiceKinds">
        <SectionHead
          id="practiceKinds" title="Exercises" count={kinds.length} total={EXERCISE_KINDS.length}
          onAll={() => setKinds([...EXERCISE_KINDS])} onNone={() => setKinds([])}
        />
        <div className="checkList">
          {EXERCISE_KINDS.map(kind => (
            <CheckRow
              key={kind}
              title={KIND_LABELS[kind][0]}
              sub={KIND_LABELS[kind][1]}
              checked={kinds.includes(kind)}
              onToggle={() => setKinds(k => toggled(k, kind))}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="practiceLessons">
        <SectionHead
          id="practiceLessons" title="Lessons" count={lessonIds.length} total={ALL_LESSON_IDS.length}
          onAll={() => setLessonIds(ALL_LESSON_IDS)} onNone={() => setLessonIds([])}
        />
        {CHAPTERS.map((chapter, i) => (
          <div key={chapter.id} className="checkGroup" role="group" aria-label={chapter.title}>
            <h3 className="eyebrow">{i + 1}. {chapter.title}</h3>
            <div className="checkList">
              {chapter.lessons.map(lesson => (
                <CheckRow
                  key={lesson.id}
                  title={lesson.title}
                  sub={lesson.newItems.slice(0, 6).map(it => displayText(it.text)).join(" · ")}
                  completed={progress.lessons[lesson.id]?.completed}
                  checked={lessonIds.includes(lesson.id)}
                  onToggle={() => setLessonIds(ids => toggled(ids, lesson.id))}
                />
              ))}
            </div>
          </div>
        ))}
      </section>

      <div className="practiceSetupFooter">
        {/* always there, so that screen readers notice when it changes */}
        <p className="hintText" role="status">{missing}</p>
        <button type="button" className="primary big" disabled={missing != undefined} onClick={() => onStart({ kinds, lessonIds })}>
          Start
        </button>
      </div>
    </div>
  )
}

function SectionHead({ id, title, count, total, onAll, onNone }: {
  id: string, title: string, count: number, total: number, onAll: () => void, onNone: () => void,
}): JSX.Element {
  return (
    <div className="checkHead">
      <h2 id={id}>{title} <span className="checkCount">{count} of {total}</span></h2>
      <button type="button" className="linkButton" onClick={onAll} aria-label={`Select all: ${title}`}>All</button>
      <button type="button" className="linkButton" onClick={onNone} aria-label={`Select none: ${title}`}>None</button>
    </div>
  )
}

function CheckRow({ title, sub, completed, checked, onToggle }: {
  title: string, sub: string, completed?: boolean, checked: boolean, onToggle: () => void,
}): JSX.Element {
  return (
    <label className={`checkRow${checked ? " checked" : ""}`}>
      <input type="checkbox" checked={checked} onChange={onToggle} />
      <span className="lessonInfo">
        <span className="lessonTitle">{title}</span>
        <span className="lessonSub">{sub}</span>
      </span>
      {completed && <span className="checkDone" role="img" aria-label="Completed">✓</span>}
    </label>
  )
}
