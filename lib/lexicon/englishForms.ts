import "server-only";

/* =========================================================
   The dictionary form of a typed English word (2026-12-29)

   lib/lexicon/inflection.ts knows plurals and the "-s" of a verb. A reader
   copies the word in front of them, though, and that is as often "went",
   "children", "stopped" or the Guardian's "organised", none of which any
   dictionary on this server lists: the offline answer to every one of them
   was nothing at all.

   So: the irregular forms, written out; the regular endings, undone the ways
   English spells them; and a British spelling led to the American one these
   dictionaries are written in ("colours" → "colour" → "color"). Guesses, most
   likely first, and as in inflection.ts one counts only when a dictionary has
   it. An ending is undone once and never twice: "ranging" is "range", and the
   "rang" it could also be cut to must not go on to "ring".

   A guess can still be a word of another kind, "parked" is not the 公園 of
   "park" and "winged" not a wing, so each says what it has to turn out to
   be: `verb` for an ending only a verb takes, `adjective` for -er and -est.

   Kept here and not in inflection.ts because the news page carries that one
   to the phone (lib/vocabulary/knownWords.ts), which has no use for this.
   ========================================================= */

export type EnglishForm = {
  form: string;
  /** The kind of word the guess only holds for; none for a plural, which any may be. */
  only?: "verb" | "adjective";
};

/** The dictionary's word, then the forms of it that no ending gives away. */
const IRREGULAR_VERBS = `
arise arose arisen
awake awoke awoken
babysit babysat
be am is are was were been being
bear bore borne
beat beaten
become became
befall befell befallen
begin began begun
bend bent
bid bade bidden
bind bound
bite bit bitten
bleed bled
blow blew blown
break broke broken
breed bred
bring brought
build built
burn burnt
buy bought
catch caught
choose chose chosen
cling clung
clothe clad
come came
creep crept
deal dealt
die dying
dig dug
do does did done
draw drew drawn
dream dreamt
drink drank drunk
drive drove driven
dwell dwelt
eat ate eaten
fall fell fallen
feed fed
feel felt
fight fought
find found
flee fled
fling flung
fly flew flown
forbid forbade forbidden
foresee foresaw foreseen
foretell foretold
forget forgot forgotten
forgive forgave forgiven
forgo forwent forgone
forsake forsook forsaken
freeze froze frozen
get got gotten
give gave given
go goes went gone
grind ground
grow grew grown
hang hung
have has had
hear heard
hide hid hidden
hold held
inlay inlaid
interweave interwove interwoven
keep kept
kneel knelt
know knew known
lay laid
lead led
lean leant
leap leapt
learn learnt
leave left
lend lent
lie lying lain
light lit
lose lost
make made
mean meant
meet met
mishear misheard
mislead misled
misspell misspelt
mistake mistook mistaken
misunderstand misunderstood
mow mown
outdo outdid outdone
outgrow outgrew outgrown
outrun outran
outsell outsold
outshine outshone
overcome overcame
overdo overdid overdone
overeat overate overeaten
overhang overhung
overhear overheard
overlay overlaid
overpay overpaid
override overrode overridden
oversee oversaw overseen
oversleep overslept
overspend overspent
overtake overtook overtaken
overthrow overthrew overthrown
partake partook partaken
pay paid
plead pled
prove proven
rebuild rebuilt
redo redid redone
remake remade
repay repaid
resell resold
retell retold
rethink rethought
rewrite rewrote rewritten
ride rode ridden
ring rang rung
rise rose risen
run ran
saw sawn
say said
see saw seen
seek sought
sell sold
send sent
sew sewn
shake shook shaken
shave shaven
shear shorn
shine shone
shoot shot
show shown
shrink shrank shrunk
sing sang sung
sink sank sunk
sit sat
slay slew slain
sleep slept
slide slid
sling slung
slink slunk
smell smelt
smite smote smitten
sneak snuck
sow sown
speak spoke spoken
speed sped
spell spelt
spend spent
spill spilt
spin spun
spit spat
spoil spoilt
spring sprang sprung
stand stood
steal stole stolen
stick stuck
sting stung
stink stank stunk
strew strewn
stride strode
strike struck stricken
string strung
strive strove striven
swear swore sworn
sweep swept
swell swollen
swim swam swum
swing swung
take took taken
teach taught
tear tore torn
tell told
think thought
thrive throve
throw threw thrown
tie tying
tread trod trodden
undergo underwent undergone
understand understood
undertake undertook undertaken
undo undid undone
unwind unwound
uphold upheld
use used using
wake woke woken
wear wore worn
weave wove woven
weep wept
win won
wind wound
withdraw withdrew withdrawn
withhold withheld
withstand withstood
wring wrung
write wrote written
`;

/*
 * -ves is written out here and not a rule: "knives" is a knife, but "saves"
 * is not "safe" and "believes" not "belief". Not here: "axes" and "bases",
 * which are oftener an axe's and a base's than an axis's and a basis's.
 */
const IRREGULAR_PLURALS = `
analysis analyses
bookshelf bookshelves
cactus cacti
calf calves
child children
crisis crises
criterion criteria
diagnosis diagnoses
dwarf dwarves
elf elves
focus foci
foot feet
forum fora
fungus fungi
genus genera
goose geese
half halves
hoof hooves
housewife housewives
hypothesis hypotheses
index indices
knife knives
leaf leaves
life lives
loaf loaves
locus loci
louse lice
man men
matrix matrices
medium media
midwife midwives
mouse mice
nucleus nuclei
oasis oases
ovum ova
ox oxen
parenthesis parentheses
passerby passersby
penknife penknives
person persons
phenomenon phenomena
podium podia
quiz quizzes
scarf scarves
self selves
sheaf sheaves
shelf shelves
stimulus stimuli
synopsis synopses
thesis theses
thief thieves
tooth teeth
werewolf werewolves
wharf wharves
wife wives
wolf wolves
woman women
`;

/* Compared, with the adverbs and the like that -er and -est below leave alone. */
const COMPARED = `
bad worse worst
early earlier earliest
far farther farthest further furthest
few fewer fewest
good better best
late later latest
little least
near nearer nearest
old elder eldest
soon sooner soonest
`;

const IRREGULAR: ReadonlyMap<string, readonly EnglishForm[]> = (() => {
  const byForm = new Map<string, EnglishForm[]>();

  const read = (source: string, only?: EnglishForm["only"]) => {
    for (const line of source.trim().split("\n")) {
      const [base, ...forms] = line.split(" ");
      for (const form of forms) {
        byForm.set(form, [...(byForm.get(form) ?? []), only ? { form: base, only } : { form: base }]);
      }
    }
  };

  read(IRREGULAR_VERBS, "verb");
  read(IRREGULAR_PLURALS);
  read(COMPARED);

  return byForm;
})();

type Rule = readonly [ending: RegExp, replacement: string, only?: EnglishForm["only"]];

const ENDINGS: readonly Rule[] = [
  [/'s$/, ""], // the teacher's

  // Plurals, and a verb's -s. "-s" before "-es": "uses" is "use" and not "us".
  [/([^aeiou])ies$/, "$1y"], // berries, carries
  [/([^s'])s$/, "$1"], // shoes, movies, eats
  [/(s|x|z|ch|sh|o)es$/, "$1"], // boxes, tomatoes
  [/([a-z]{2,}(?:wo)?m)en$/, "$1an"], // firemen, policewomen
  [/([a-z]{2,}child)ren$/, "$1"], // grandchildren
  [/([a-z]{3,}a)e$/, "$1"], // larvae
  [/([a-z]{4,})i$/, "$1us"], // syllabi; not mini
  [/([a-z]{4,}[^aeiou]|[a-z]{3,}[iu])a$/, "$1um"], // strata, stadia

  /*
   * -ing and -ed. A short word that kept its one consonant lost an "e", or it
   * would have doubled it: "hoping" is "hope" and "hopping" is "hop".
   */
  [/([^aeiou]*[aeiou])([bdglmnprtvz])\2ing$/, "$1$2", "verb"], // stopping
  [/^([^aeiou]*[aeiou][bcdgklmnprstvz])ing$/, "$1e", "verb"], // making
  [/([a-z]+ic)k(?:ing|ed)$/, "$1", "verb"], // panicking, mimicked
  [/([a-z]{2,})ing$/, "$1", "verb"], // walking
  [/([a-z]{2,})ing$/, "$1e", "verb"], // arriving
  [/([^aeiou])ied$/, "$1y", "verb"], // carried
  [/([^aeiou]*[aeiou])([bdglmnprtvz])\2ed$/, "$1$2", "verb"], // stopped
  [/^([^aeiou]*[aeiou][bcdgklmnprstvz])ed$/, "$1e", "verb"], // hoped
  [/([a-z]{2,})ed$/, "$1", "verb"], // walked
  [/([a-z]{2,})ed$/, "$1e", "verb"], // arrived

  // -er, -est
  [/([^aeiou])i(?:er|est)$/, "$1y", "adjective"], // happier
  [/([^aeiou]*[aeiou])([bdglmnprt])\2(?:er|est)$/, "$1$2", "adjective"], // bigger
  [/([a-z]{2,})(?:er|est)$/, "$1", "adjective"], // older
  [/([a-z]{2,})(?:er|est)$/, "$1e", "adjective"], // nicer
];

/** Verbs that take no ending: "canned" food is no 可以, nor a "willing" helper a 會. */
const WITHOUT_ENDINGS = new Set(["can", "may", "must", "will"]);

/*
 * British to American, the one spelling these dictionaries are written in.
 * The words that end so in both (hour, tour, exercise, surprise) are simply
 * not listed under the other one, so a wrong guess finds nothing.
 */
const SPELLINGS: readonly Rule[] = [
  [/our/, "or"], // colour, favourite, neighbourhood
  [/ctis(e|ed|es|ing)$/, "ctic$1"], // practise
  [/is(e|ed|es|er|ers|ing|ation|ations)$/, "iz$1"], // organise, realisation
  [/ys(e|ed|es|ing)$/, "yz$1"], // analyse
  [/([bcghtv])re$/, "$1er"], // centre, theatre, fibre, meagre
  [/([aeiou][^aeiou]+)ogue$/, "$1og"], // catalogue, not vogue
  [/ence$/, "ense"], // defence, licence
  [/ll(?=[a-z])/, "l"], // counsellor, marvellous
  [/([^l])l(ment|ful|fully)?$/, "$1ll$2"], // enrol, instalment, skilful
  [/amme$/, "am"], // programme
  [/(?:ae|oe)(?=[a-z]{3})/, "e"], // paediatric, manoeuvre; not shoes or poet
  [/rrhoea$/, "rrhea"], // diarrhoea
  [/eable$/, "able"], // likeable, sizeable
  [/grey/, "gray"],
  [/mould/, "mold"],
  [/plough/, "plow"],
  [/pyjama/, "pajama"],
  [/tyre/, "tire"],
];

/** The ones no rule leads there. */
const SPELT_ANOTHER_WAY = new Map([
  ["aeroplane", "airplane"],
  ["draught", "draft"],
  ["gaol", "jail"],
  ["kerb", "curb"],
  ["mollusc", "mollusk"],
  ["moustache", "mustache"],
  ["sulphur", "sulfur"],
  ["titbit", "tidbit"],
]);

/** Under four letters nothing is guessed at: "is" and "as" are not plurals. */
const SHORTEST_GUESS = 4;

function undo(word: string, rules: readonly Rule[]): EnglishForm[] {
  if (word.length < SHORTEST_GUESS) return [];

  return rules.flatMap(([ending, replacement, only]) => {
    if (!ending.test(word)) return [];

    const form = word.replace(ending, replacement);
    if (form === word || form.length < 2) return [];
    if (only && WITHOUT_ENDINGS.has(form)) return [];

    return [only ? { form, only } : { form }];
  });
}

/** A British spelling's American ones; two rules deep, for "manoeuvre". */
function american(word: string): string[] {
  const written = SPELT_ANOTHER_WAY.get(word);
  if (written) return [written];

  const once = undo(word, SPELLINGS).map(({ form }) => form);
  return [...once, ...once.flatMap((form) => undo(form, SPELLINGS).map((next) => next.form))];
}

/** A single word's guesses, and the American spelling of the word and of each of them. */
function wordForms(word: string): EnglishForm[] {
  const forms = [...(IRREGULAR.get(word) ?? []), ...undo(word, ENDINGS)];

  return [
    ...forms,
    ...american(word).map((form) => ({ form })),
    ...forms.flatMap(({ form, only }) =>
      american(form).map((spelt) => (only ? { form: spelt, only } : { form: spelt })),
    ),
  ];
}

/**
 * Possible dictionary forms of `text`, most likely first; never `text` itself.
 *
 * A phrase is guessed at by its last word ("credit cards") and by its first
 * ("gave up"), and with a hyphen where it has a space or the other way round
 * ("part time"), which are the same words to whoever typed them.
 */
export function englishForms(text: string): EnglishForm[] {
  const word = text.trim();
  const guesses: EnglishForm[] = [];

  if (/^[a-z'é-]+$/.test(word)) guesses.push(...wordForms(word));

  if (word.includes("-")) guesses.push({ form: word.replace(/-/g, " ") });

  const words = word.split(" ");
  if (words.length > 1 && words.length <= 5) {
    guesses.push({ form: words.join("-") });

    const last = words[words.length - 1];
    guesses.push(
      ...wordForms(last).map(({ form }) => ({ form: [...words.slice(0, -1), form].join(" ") })),
      ...wordForms(words[0]).map(({ form }) => ({ form: [form, ...words.slice(1)].join(" ") })),
    );
  }

  const seen = new Set<string>([word]);
  return guesses.filter(({ form, only }) => {
    const key = `${form}|${only ?? ""}`;
    if (form === word || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
