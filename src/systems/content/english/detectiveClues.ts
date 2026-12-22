import type { TextDetectiveQuestion } from './satsSpec';

// Each additional clue is keyed by its passage. Its answer is a selectable
// quotation, so the same task works by finding evidence or picking a tile.
// EnglishReadingShell shuffles all four choices and carries the key with it.
type Set = Record<string, TextDetectiveQuestion[]>;
function clue(id:string, skillTag:TextDetectiveQuestion['skillTag'], difficulty:TextDetectiveQuestion['difficulty'],
  questionText:string, answer:string, other:[string,string,string]): TextDetectiveQuestion {
  return {id:'td-'+id, skillTag, difficulty, questionText, options:[answer,...other], correctAnswerIndex:0};
}

export const detectiveClues: Set = {
  'The Beacon Room': [
    clue('beacon-key','retrieval','easy','Where did Uncle Renn find the brass key?',
      'on its hook',['beside a coil of rope','on the lowest shelf','in the notebook']),
    clue('beacon-tin','literal-comprehension','easy','What did Ada carry up the stairs with both hands?',
      'a blue tin',['a clean cloth','a small notebook','the heavy brass key']),
    clue('beacon-motion','evidence','medium','Which words show that the lamp was turning again?',
      'its bright beam swept across the water',['the light flickered','the lamp’s wick was dry','the boats changed course']),
    clue('beacon-result','sequence','medium','What did Ada do just after Uncle Renn labelled the tin?',
      'cleared a space on the lowest shelf',['filled the reservoir','followed Uncle Renn up the stairs','waved to the sailor']),
    clue('beacon-sign','evidence','hard','Which detail at breakfast shows that turning the handle had hurt Ada?',
      'the red marks on her hands',['the weight of the tin','the sailor’s raised arm','the neat columns of notes']),
  ],
  'Why Reedbeds Matter': [
    clue('reed-roots','retrieval','easy','What holds the mud together in a reedbed?',
      'tangled roots',['nesting birds','young fish','open pools']),
    clue('reed-cut','retrieval','easy','When do the volunteers cut small sections of reeds?',
      'in late winter',['in spring','during the nesting season','at high tide']),
    clue('reed-ground','evidence','medium','Which phrase gives a reason to keep visitors on the boardwalk?',
      'helps protect the new shoots',['count birds','record water depth','take litter home']),
    clue('reed-variety','literal-comprehension','medium','Some birds hide among dense stems. Where do other birds feed?',
      'beside open water',['on the boardwalk','among the roots','at the entrance']),
    clue('reed-photos','evidence','hard','What makes it easier to compare the team’s photographs?',
      'Using the same viewpoints',['photographing only the birds','waiting until late winter','recording the tide each day']),
  ],
  'A Letter from the Winter Fair': [
    clue('fair-meet','retrieval','easy','Where did Mr Ellis ask the class to meet?',
      'by the stone fountain',['at the repair stall','near the bakery','on the bus']),
    clue('fair-float','literal-comprehension','easy','What helped Sam’s second paper boat float, according to Lila?',
      'the wider base',['a longer sail','a double layer of paper','a smaller bowl']),
    clue('fair-rain','sequence','medium','Where did everyone shelter when the shower began?',
      'beneath the striped awning',['beside the fountain','inside the bakery','at the glass stall']),
    clue('fair-photo','evidence','medium','What helped Sam recognise the bakery in the old photograph?',
      'its round window',['the shop sign','the smell of cinnamon','its striped awning']),
    clue('fair-poem','evidence','hard','Which words in the poem refer to Lila mending her bag?',
      'A broken strap can start again',['A failed boat teach a skill','A tiny bird will hold the fair','The fountain kept a silver song']),
  ],
};
