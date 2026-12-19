import { ReactNode, useEffect, useRef, useState } from "react"
import { ExerciseKind } from "../course/types"
import { Exercise } from "../lib/lesson_gen"
import { displayText } from "../lib/morse"
import { player } from "../lib/player"
import { Settings } from "../lib/settings"
import { Timing } from "../lib/timing"
import { ListenExercise } from "./exercises/listen_exercise"
import { TapExercise } from "./exercises/tap_exercise"
import { ExerciseProps } from "./exercises/types"
import { WriteTilesExercise } from "./exercises/write_tiles_exercise"
import { MorseCode } from "./morse_code"
import "./lesson_player.css"

interface Props {
  exercise: Exercise
  exerciseKey: string // different for every question, even when the same one comes up again
  timing: Timing
  settings: Settings
  header: ReactNode // what goes along the top: how it's going, and a way out
  onAnswer: (correct: boolean) => void // as soon as it's marked
  onNext: () => void // once the question has slid away
}

const ADVANCE_DELAY = 1000 // ms a right answer is shown before moving on
const SLIDE_OUT = 300 // ms; matches .exerciseSlide.leaving in the CSS

// ExerciseRunner shows one exercise, marks it, and slides it away when it's time for
// the next. Lessons and practice both use it, and each decides what the next one is.
export function ExerciseRunner({
  exercise, exerciseKey, timing, settings, header, onAnswer, onNext,
}: Props): JSX.Element {
  const [feedback, setFeedback] = useState<boolean>()
  const [leaving, setLeaving] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => () => {
    timers.current.forEach(clearTimeout)
    player.stop()
  }, [])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms))
  }

  const answer = (correct: boolean) => {
    if (feedback != undefined) {
      return
    }
    player.stop()
    player.chime(correct)
    setFeedback(correct)
    onAnswer(correct)
    if (correct) {
      later(advance, ADVANCE_DELAY)
    }
  }

  const advance = () => {
    if (leaving) {
      return
    }
    setLeaving(true)
    later(() => {
      setLeaving(false)
      setFeedback(undefined)
      onNext()
    }, SLIDE_OUT)
  }

  return (
    <div className="lessonPlayer">
      <header className="lessonTop">{header}</header>

      <div className="exerciseViewport">
        <div key={exerciseKey} className={`exerciseSlide${leaving ? " leaving" : ""}`}>
          <ExerciseView
            exercise={exercise}
            timing={timing}
            keyUnitMs={1200 / settings.keyWpm}
            locked={feedback != undefined}
            onAnswer={answer}
          />
        </div>
      </div>

      {feedback != undefined && (
        <FeedbackBar correct={feedback} exercise={exercise} onContinue={advance} />
      )}
    </div>
  )
}

function ExerciseView(props: ExerciseProps): JSX.Element {
  const kind: ExerciseKind = props.exercise.kind
  switch (kind) {
    case "listenReadTiles": return <ListenExercise {...props} showCode answer="tiles" />
    case "listenReadText": return <ListenExercise {...props} showCode answer="text" />
    case "listenTiles": return <ListenExercise {...props} showCode={false} answer="tiles" />
    case "listenText": return <ListenExercise {...props} showCode={false} answer="text" />
    case "writeTiles": return <WriteTilesExercise {...props} />
    case "tap": return <TapExercise {...props} />
  }
}

function FeedbackBar({ correct, exercise, onContinue }: { correct: boolean, exercise: Exercise, onContinue: () => void }): JSX.Element {
  const continueRef = useRef<HTMLButtonElement>(null)
  useEffect(() => continueRef.current?.focus(), [])
  const { text, meaning } = exercise.item
  return (
    <div className={`feedbackBar ${correct ? "correct" : "wrong"}`} role="status">
      <div className="feedbackInner">
        <div className="feedbackText">
          <strong>{correct ? pick(PRAISE, text) : "Not quite"}</strong>
          {!correct && (
            <div className="feedbackAnswer">
              <span>The answer was <b>{displayText(text)}</b></span>
              <MorseCode text={text} size="small" />
            </div>
          )}
          {meaning && <div className="feedbackMeaning">{displayText(text)} means “{meaning}”</div>}
        </div>
        {!correct && (
          <button ref={continueRef} type="button" className="primary" onClick={onContinue}>Continue</button>
        )}
      </div>
    </div>
  )
}

const PRAISE = ["Nice!", "Correct!", "Great!", "Spot on!", "Well done!", "Yes!"]

function pick(list: string[], key: string): string {
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return list[(h + Math.floor(Date.now() / 1000)) % list.length]
}
