import {
  Atom,
  BookOpen,
  BookOpenText,
  Calculator,
  Dna,
  FlaskConical,
  Globe,
  GraduationCap,
  Landmark,
  Languages,
  Laptop,
  NotebookPen,
  Puzzle,
  Scale,
  Sigma,
} from 'lucide-react'

// A decorative picture for a course card, chosen from words in the course name. It
// only illustrates the subject and states nothing about the course. The first rule
// that matches wins, so the more specific ones come first.
const RULES = [
  [/bolalar|kids|maktabgacha/, Puzzle],
  [/ielts|toefl|duolingo|\bsat\b/, GraduationCap],
  [/ona tili|adabiyot/, BookOpenText],
  [/ingliz|english|\brus\b|nemis|arab|korey|turk|xitoy|fransuz|yapon|\btil\b|\btili\b/, Languages],
  [/mental|arifmetika/, Calculator],
  [/matem|algebra|geometr/, Sigma],
  [/fizika/, Atom],
  [/kimyo/, FlaskConical],
  [/biolog/, Dna],
  [/tarix/, Landmark],
  [/geograf/, Globe],
  [/huquq/, Scale],
  [/kompyuter|dastur|python|java|frontend|backend|\bweb\b|\bit\b|savodxon/, Laptop],
  [/abituriyent|\bdtm\b|\btest\b|imtihon/, NotebookPen],
]

/** "Ingliz tili (CEFR)" → Languages; anything unknown → BookOpen. */
export function courseIcon(name = '') {
  const text = name.toLowerCase().replace(/[‘’ʻʼ'`]/g, '')
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? BookOpen
}
