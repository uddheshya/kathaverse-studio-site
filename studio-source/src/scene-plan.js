// A local, deterministic scene planner. The original wording remains in each shot.
const beatBreak = /(?:[.!?।;]+\s+|\n+|\s+(?=(?:and then|then|next|finally|after that|फिर|इसके बाद|अंत में)\s))/iu;
const targetShots = { 15: 3, 30: 4, 60: 5, 120: 6 };

const emotionPatterns = [
  ['happy', /\b(?:happy|happily|joy|joyful|excited|laugh(?:s|ing)?|smil(?:e|es|ing)|cheerful|prasann|khush|hansi)\b|खुश|खुशी|हँस|हंस|मुस्कुर/iu],
  ['sad', /\b(?:sad|sadly|grief|grieving|cry(?:ing)?|cries|weeps?|tears?|lonely|heartbroken|udaas|dukhi|rota|roti)\b|उदास|दुखी|रोता|रोती|आँसू|आंसू/iu],
  ['angry', /\b(?:angry|anger|furious|annoyed|rage|shout(?:s|ing)?|gussa|naraz)\b|गुस्सा|नाराज़|नाराज|चिल्ला/iu],
  ['fearful', /\b(?:afraid|scared|fearful|terrified|frightened|nervous|dara|ghabraya)\b|डर|घबराया|घबराई/iu],
  ['surprised', /\b(?:surprised|astonished|shocked|amazed|wonder|hairan|chaunk)\b|चकित|हैरान|चौंक/iu],
  ['determined', /\b(?:determined|brave|courage|resolute|focused|sahas|himmat)\b|ठान|दृढ़|बहादुर/iu],
  ['curious', /\b(?:curious|wondering|wondered|investigates?|explores?|khoj|hairat)\b|जिज्ञासा|सोचता|सोचती/iu],
  ['calm', /\b(?:calm|peaceful|gentle|soothing|relaxed|shaant|sukoon)\b|शांत|सुकून|धीरे से/iu],
];
export function emotionOf(text) {
  return emotionEvents(String(text || ''))[0]?.emotion || 'neutral';
}
function emotionEvents(text) {
  return emotionPatterns.flatMap(([emotion, pattern]) => {
    const re = new RegExp(pattern.source, pattern.flags + 'g');
    return [...text.matchAll(re)].map(match => ({ emotion, index: match.index, end: match.index + match[0].length }));
  }).sort((a, b) => a.index - b.index);
}
function clausesOf(text) {
  const separator = /[,;.!?।]|\b(?:and then|then|when|while|but|because|after that|before)\b|फिर|लेकिन|जब|क्योंकि|इसके बाद/giu;
  const clauses = [];
  let start = 0;
  for (const match of text.matchAll(separator)) {
    if (match.index > start) clauses.push({ start, end: match.index, text: text.slice(start, match.index) });
    start = match.index + match[0].length;
  }
  if (start < text.length) clauses.push({ start, end: text.length, text: text.slice(start) });
  return clauses.length ? clauses : [{ start: 0, end: text.length, text }];
}
function emotionTracks(text, entities) {
  const tracks = new Map(entities.map(entity => [entity, []]));
  const clauses = clausesOf(text);
  const actorKinds = new Set(['person','robot','cat','dog','rabbit','bird','fish','dragon']);
  for (const event of emotionEvents(text)) {
    const clause = clauses.find(item => event.index >= item.start && event.index <= item.end);
    if (!clause) continue;
    let candidates = entities.filter(entity => entity.name && matches(escapePattern(entity.name), clause.text).length);
    if (!candidates.length) candidates = entities.filter(entity => entity.index >= clause.start && entity.index < clause.end);
    if (candidates.length > 1) candidates = [candidates.sort((a, b) => {
      const aAt = matches(escapePattern(a.name || a.text || ''), clause.text)[0]?.index ?? -1;
      const bAt = matches(escapePattern(b.name || b.text || ''), clause.text)[0]?.index ?? -1;
      return Math.abs(event.index - clause.start - aAt) - Math.abs(event.index - clause.start - bAt);
    })[0]];
    if (!candidates.length && /\b(?:she|he|they|it|her|him|them)\b|वह|उसने|वे|उसे/iu.test(clause.text)) {
      const people = entities.filter(entity => entity.kind === 'person' && entity.index < clause.start);
      const earlier = entities.filter(entity => actorKinds.has(entity.kind) && entity.index < clause.start);
      const femininePronoun = /\b(?:she|her)\b/iu.test(clause.text);
      candidates = femininePronoun && people.length ? [people.at(-1)] :
        earlier.length ? [earlier.at(-1)] : entities.filter(entity => actorKinds.has(entity.kind)).slice(0, 1);
    }
    if (!candidates.length) {
      const actors = entities.filter(entity => actorKinds.has(entity.kind));
      if (actors.length === 1) candidates = actors;
    }
    if (candidates[0]) tracks.get(candidates[0])?.push({ at: text.length ? event.index / text.length : 0, emotion: event.emotion });
  }
  return tracks;
}

export function analyzePrompt(prompt, characters = []) {
  const text = String(prompt || '').trim();
  const plan = planScene({ visual: text }, characters);
  const emotions = [...new Set(emotionEvents(text).map(event => event.emotion))];
  const actions = [...new Set(actionPatterns.filter(([, pattern]) => matches(pattern, text).length).map(([name]) => name))];
  const subjectsFound = [...new Set(subjects.filter(([, pattern]) => matches(pattern, text).length).map(([name]) => name))];
  const suggestions = [];
  if (!subjectsFound.length && !characters.length) suggestions.push('Name the main character and add one visual detail so the generator can keep them recognizable.');
  if (!actions.length) suggestions.push('Add one visible action, such as walking, turning, reaching, or speaking.');
  if (!emotions.length) suggestions.push('Describe how the character feels and what their face or body should show.');
  if (!/(?:before|until|after|because|but|फिर|क्योंकि|लेकिन|तब|uske baad|kyunki)/iu.test(text))
    suggestions.push('Add a cause or turning point, then say how the scene ends.');
  return {
    summary: [
      plan.entities.length ? 'Characters or subjects: ' + plan.entities.map(entity => entity.name || entity.kind).join(', ') : '',
      'Setting: ' + plan.environment,
      actions.length ? 'Actions: ' + actions.join(', ') : '',
      emotions.length ? 'Emotional cues: ' + emotions.join(', ') : 'Emotional cues: not explicit yet',
    ].filter(Boolean).join(' · '),
    suggestions: suggestions.slice(0, 4),
    emotionalArc: emotions.length ? emotions.join(' → ') : 'Add an emotion cue to guide expression.',
    polishedPrompt: text,
    source: 'local',
  };
}

export function makePromptStory(brief) {
  const duration = Number(brief.duration);
  const prompt = String(brief.prompt || '').trim();
  if (!prompt || !targetShots[duration]) throw new Error('Add a prompt and choose a duration.');
  const beats = prompt.split(beatBreak).map(s => s.trim()).filter(Boolean);
  const count = Math.max(Math.ceil(duration / 60), Math.min(targetShots[duration], beats.length));
  const scenes = Array.from({ length: count }, (_, i) => {
    const start = Math.floor(i * beats.length / count);
    const end = Math.max(start + 1, Math.floor((i + 1) * beats.length / count));
    const visual = beats.slice(start, end).join('. ') || prompt;
    // Keep camera direction empty unless the writer actually asked for one.
    // Invented shot changes can contradict the prompt and make the free preview feel random.
    const cameraCue = visual.match(/\b(?:wide(?:\s+angle)?\s+shot|medium\s+shot|close(?:-up)?(?:\s+shot)?|tracking\s+shot|aerial\s+shot|overhead\s+shot|low[- ]angle\s+shot|pan(?:s|ning)?\s+(?:left|right)|tilt(?:s|ing)?\s+(?:up|down)|zoom(?:s|ing)?\s+in)\b/iu);
    return {
      title: 'Shot ' + String(i + 1).padStart(2, '0'),
      visual,
      camera: cameraCue?.[0] || '',
      sound: /rain|बारिश|baarish/iu.test(visual) ? 'Rain ambience' :
        /forest|bird|jungle|जंगल|पक्षी/iu.test(visual) ? 'Forest ambience' : '',
      durationSeconds: Math.floor(duration / count) + (i < duration % count ? 1 : 0),
      dialogue: [],
    };
  });
  const lines = (brief.characters || []).flatMap(character =>
    String(character.dialogue || '').split(/\n+|(?<=[.!?।])\s+/u).map(line => line.trim()).filter(Boolean)
      .map(line => ({ character: character.name, line })));
  if (!lines.length && brief.characters?.[0]?.name) {
    for (const match of prompt.matchAll(/["“]([^"”\n]{1,400})["”]/gu)) {
      lines.push({ character: brief.characters[0].name, line: match[1] });
    }
  }
  lines.slice(0, 72).forEach((line, i, all) => {
    const index = Math.min(count - 1, Math.floor(i * count / all.length));
    if (scenes[index].dialogue.length < 12) scenes[index].dialogue.push(line);
  });
  return {
    title: prompt.split(/[.!?।\n]/u)[0].slice(0, 70) || 'Prompt story',
    synopsis: prompt,
    logline: '',
    scenes,
  };
}

const subjects = [
  ['robot', 'robots?|रोबोट|robot'], ['cat', 'cats?|kittens?|बिल्ली|billi'],
  ['dog', 'dogs?|pupp(?:y|ies)|कुत्त[ाीेे]|कुतिया|kutta|kuttiya'],
  ['rabbit', 'rabbits?|bunn(?:y|ies)|खरगोश|khargosh'],
  ['bird', 'birds?|sparrows?|parrots?|पक्षी|चिड़िया|चिड़िया|पंछी|chidiya'],
  ['fish', 'fish(?:es)?|मछली|machhli'], ['dragon', 'dragons?|ड्रैगन'],
  ['car', 'cars?|taxi|bus(?:es)?|गाड़ी|गाड़ी|कार|gaadi'],
  ['bicycle', 'bicycles?|bikes?|साइकिल|cycle'], ['train', 'trains?|metro|ट्रेन|रेलगाड़ी'],
  ['boat', 'boats?|ships?|sailboats?|नाव|जहाज|jahaz'],
  ['rocket', 'rockets?|spaceships?|starships?|रॉकेट|अंतरिक्षयान'],
  ['book', 'books?|notebooks?|किताब|पुस्तक|kitab'], ['cup', 'cups?|mugs?|चाय का कप|कप'],
  ['laptop', 'laptops?|computers?|लैपटॉप|कंप्यूटर'],
  ['flower', 'flowers?|roses?|फूल|phool'], ['ball', 'balls?|गेंद|gend'],
  ['house', 'houses?|cottages?|घर|मकान|ghar'], ['castle', 'castles?|palaces?|महल|किला'],
  ['table', 'tables?|desks?|मेज़|मेज|table'],
  ['tree', 'trees?|पेड़|पेड़|ped'], ['person', 'people|persons?|girls?|boys?|women|woman|men|man|children|child|inventors?|लड़की|लड़की|लड़का|लड़का|इंसान|बच्चा|महिला|आदमी|ladka|ladki|baccha|bachcha|aadmi|aurat|mahila|insaan'],
];
const actionPatterns = [
  // Movement and body position
  ['run', 'runs?|running|ran|sprints?|jog(?:s|ged|ging)?|दौड़\\u094d?ता|दौड़\\u094d?ती|दौड़ना|daud(?:ta|ti|te|na)?|bhaag(?:ta|ti|te|na)?|भागता|भागती'],
  ['walk', 'walk(?:s|ed|ing)?|stroll(?:s|ed|ing)?|wanders?|march(?:es|ed|ing)?|चलता|चलती|चलना|चलकर|चलते|chal(?:ta|ti|te|na)?'],
  ['climb', 'climb(?:s|ed|ing)?(?!\\s+down)|ascend(?:s|ed|ing)?|scale(?:s|d|ing)?|scrambl(?:e|es|ed|ing)|चढ़ता|चढ़ती|चढ़ना|चढ़कर|चढ़ता|चढ़ती|चढ़ना|सीढ़ी चढ़|सीढ़ियाँ चढ़|सीढ़ियों पर चढ़|seedhi(?:yan)? chadh(?:ta|ti|te|na)?|sidhiyan chadh(?:ta|ti|te|na)?'],
  ['descend', 'descend(?:s|ed|ing)?|climb(?:s|ed|ing)? down|walks? down (?:the )?stairs?|उतरता|उतरती|उतरना|neeche utar(?:ta|ti|te|na)?'],
  ['crawl', 'crawl(?:s|ed|ing)?|creep(?:s|ing)?|रेंगता|रेंगती|रेंगना|reng(?:ta|ti|te|na)?'],
  ['slide', 'slides?|sliding|slips?|slipping|फिसलता|फिसलती|फिसलना|phisal(?:ta|ti|te|na)?'],
  ['roll', 'rolls?|rolling|लुढ़कता|लुढ़कती|लुढ़कना|ludhak(?:ta|ti|te|na)?'],
  ['jump', 'jump(?:s|ed|ing)?|leap(?:s|ed|ing)?|leapt|bounds?|कूदता|कूदती|कूदना|kood(?:ta|ti|te|na)?'],
  ['dive', 'dives?|diving|डुबकी लगाता|डुबकी लगाती|dubki lagata|dubki lagati'],
  ['hop', 'hops?|hopping|skips?|skipping|उछलता|उछलती|फुदकता|uchhal(?:ta|ti|te|na)?'],
  ['dance', 'danc(?:e|es|ed|ing)|नाचता|नाचती|नाचना|naach(?:ta|ti|te|na)?'],
  ['spin', 'spins?|spinning|rotates?|rotated|rotating|turns?(?: around)?|turned|turning(?: around)?|घूमता|घूमती|घूमना|ghoom(?:ta|ti|te|na)?'],
  ['fly', 'flies|flew|flying|soars?|उड़ता|उड़ती|उड़ना|ud(?:ta|ti|te|na)?'],
  ['swim', 'swims?|swam|swimming|तैरता|तैरती|तैरना|tair(?:ta|ti|te|na)?'],
  ['drive', 'drives?|drove|driving|चला रहा|चला रही|gaadi chala(?:ta|ti|te|na)?'],
  ['ride', 'rides?|rode|riding|cycles?|cycling|सवारी करता|साइकिल चलाता|साइकिल चलाती|cycle chala(?:ta|ti|te|na)?'],
  ['fall', 'falls?|fell|fallen|falling|गिरता|गिरती|गिरना|gir(?:ta|ti|te|na)?'],
  ['bend', 'bends?|bent|bending|leans?|leaned|leaning|झुकता|झुकती|झुकना|jhuk(?:ta|ti|te|na)?'],
  ['crouch', 'crouch(?:es|ed|ing)?|squats?|squatting|दुबकता|बैठकर झुक|jhuk kar baith'],
  ['kneel', 'kneels?|kneeling|घुटने टेकता|घुटनों पर बैठता|ghutne tek(?:ta|ti|na)?'],
  ['sit', 'sits?|sitting|sat|seated|बैठता|बैठती|बैठा|बैठी|baith(?:ta|ti|te|na)?'],
  ['lie_down', 'lies? down|lying down|lays? down|लेटता|लेटती|लेटना|let(?:ta|ti|te|na)?'],
  ['stand_up', 'stands? up|standing up|stood up|gets? up|उठकर खड़ा|खड़ी होती|खड़ा होता|khada hota|khadi hoti'],
  ['stretch', 'stretches?|stretching|अंगड़ाई|अंगड़ाई|खिंचाव करता|angdai leta|angdai leti'],
  ['stand', 'stands?(?!\\s+up)|standing(?!\\s+up)|stood(?!\\s+up)|खड़ा है|खड़ी है|खड़ा रहता|खड़ी रहती|khada hai|khadi hai'],
  ['wake_up', 'wakes? up|waking up|जागता|जागती|जागना|jaag(?:ta|ti|te|na)?'],
  ['reach', 'reaches?|reaching|पहुँचता|पहुँचती|हाथ बढ़ाता|हाथ बढ़ाता|haath badha(?:ta|ti|te|na)?'],
  ['step_over', 'steps? over|steps? across|climbs? over|लांघता|लांघती|लांघना|langh(?:ta|ti|te|na)?'],
  ['stop', 'stops?|stopping|halts?|रुकता|रुकती|रुकना|ruk(?:ta|ti|te|na)?'],
  // Gestures, expressions, and interaction
  ['wave', 'waves?|waving|हाथ हिलाता|हाथ हिलाती|हाथ हिलाकर|haath hila(?:ta|ti|te|na)?'],
  ['point', 'points?|pointing|इशारा करता|उंगली दिखाता|ungli dikhata'],
  ['raise_hand', 'raises? (?:a )?hand|raising (?:a )?hand|हाथ उठाता|हाथ उठाती|haath uthata|haath uthati'],
  ['high_five', 'high.?fives?|high.?fiving|ताली मिलाता|ताली मिलाती|haath par taali'],
  ['nod', 'nods?|nodding|सिर हिलाता|सिर हिलाती|sir hilata|sir hilati'],
  ['shake_head', 'shakes? (?:his |her )?head|shaking (?:his |her )?head|सिर हिलाकर मना|sir hila kar mana'],
  ['shrug', 'shrugs?|shrugging|कंधे उचकाता|कंधे उचकाती|kandhe uchkata|kandhe uchkati'],
  ['clap', 'clap(?:s|ped|ping)?|applauds?|तालियाँ बजाता|ताली बजाता|taali bajata|taali bajati'],
  ['salute', 'salutes?|saluting|सलाम करता|सलामी देता|salaam karta|salaam karti'],
  ['cheer', 'cheers?|cheering|celebrates?|जश्न मनाता|खुशी से उछलता|jashn manata'],
  ['hug', 'hug(?:s|ged|ging)?|embraces?|गले लगाता|गले लगाती|gale lagata|gale lagati'],
  ['handshake', 'shakes? hands?|shaking hands|handshakes?|हाथ मिलाता|हाथ मिलाती|haath milata|haath milati'],
  ['talk', 'talk(?:s|ed|ing)?|speaks?|speaking|says?|said|बोलता|बोलती|कहता|कहती|bol(?:ta|ti|te|na)?'],
  ['whisper', 'whispers?|whispering|फुसफुसाता|फुसफुसाती|धीरे से बोलता|धीरे से बोलती|fusfusata|fusfusati'],
  ['shout', 'shouts?|shouting|yells?|yelling|चिल्लाता|चिल्लाती|चिल्लाना|chillata|chillati'],
  ['sing', 'sings?|singing|गाता|गाती|गाना|ga(?:ta|ti|te|na)?'],
  ['listen', 'listens?|listening|सुनता|सुनती|सुनना|sun(?:ta|ti|te|na)?'],
  ['look', 'looks?|looking|stares?|watches?|देखता|देखती|देखना|dekh(?:ta|ti|te|na)?'],
  ['laugh', 'laughs?|laughing|giggles?|हँसता|हंसता|हँसती|हंसती|हँसना|hans(?:ta|ti|te|na)?'],
  ['cry', 'cries|crying|weeps?|sobs?|रोता|रोती|रोना|rota|roti|rona'],
  ['yawn', 'yawns?|yawning|जम्हाई लेता|जम्हाई लेती|jamhai leta|jamhai leti'],
  ['sneeze', 'sneezes?|sneezing|छींकता|छींकती|chheenk(?:ta|ti|te|na)?'],
  ['cough', 'coughs?|coughing|खाँसता|खांसता|खाँसती|khans(?:ta|ti|te|na)?'],
  ['pray', 'prays?|praying|प्रार्थना करता|प्रार्थना करती|दुआ करता|dua karta|dua karti'],
  ['meditate', 'meditates?|meditating|ध्यान करता|ध्यान लगाता|dhyan karta|dhyan lagata'],
  ['bow', 'bows?|bowing|नमस्कार करता|झुककर अभिवादन|jhuk kar naman'],
  ['kiss', 'kisses|kissing|चूमता|चूमती|चूमना|choom(?:ta|ti|te|na)?'],
  ['fight', 'fights?|fighting|लड़ता|लड़ती|लड़ना|lad(?:ta|ti|te|na)?'],
  ['punch', 'punch(?:es|ed|ing)?|घूंसा मारता|घूँसा मारता|ghunsa marta|ghunsa marti'],
  ['kick', 'kick(?:s|ed|ing)?|लात मारता|लात मारती|laat marta|laat marti'],
  ['swing', 'swings?|swinging|झूलता|झूलती|झूलना|jhool(?:ta|ti|te|na)?'],
  // Everyday actions and object interaction
  ['hold', 'holds?|holding|carries|carry|carrying|पकड़ता|पकड़ता|पकड़ती|हाथ में रखता|लिए चलता|utha kar le jata'],
  ['push', 'push(?:es|ed|ing)?|shoves?|धक्का देता|धक्का देती|dhakka deta|dhakka deti'],
  ['pull', 'pulls?|pulled|pulling|drags?|खींचता|खींचती|खींचना|kheench(?:ta|ti|te|na)?'],
  ['lift', 'lifts?|lifting|raises?|उठाता|उठाती|उठाना|utha(?:ta|ti|te|na)?'],
  ['throw', 'throws?|threw|throwing|tosses?|फेंकता|फेंकती|फेंकना|phenk(?:ta|ti|te|na)?'],
  ['catch', 'catch(?:es|ing)?|caught|grabs?|पकड़ लेता|पकड़ लेती|लपकता|lapak(?:ta|ti|te|na)?'],
  ['pick_up', 'picks? up|picked up|picking up|उठाकर|उठा लेता|उठा लेती|utha leta|utha leti'],
  ['put_down', 'puts? down|putting down|रखता है|नीचे रखता|neeche rakhta|neeche rakhti'],
  ['open', 'open(?:s|ed|ing)?|खोलता|खोलती|खुलता|खुलती|khol(?:ta|ti|te|na)?'],
  ['close', 'close(?:s|d|ing)?|बंद करता|बंद करती|band karta|band karti'],
  ['read', 'reads?|reading|पढ़ता|पढ़ती|पढ़ना|padh(?:ta|ti|te|na)?'],
  ['write', 'writes?|wrote|writing|लिखता|लिखती|लिखना|likh(?:ta|ti|te|na)?'],
  ['type', 'types?|typing|टाइप करता|टाइप करती|type karta|type karti'],
  ['use_phone', 'uses? (?:a )?phone|using (?:a )?phone|texts?|texting|फोन चलाता|फोन चलाती|phone chalata|phone chalati'],
  ['eat', 'eats?|ate|eating|खाता|खाती|खाना खाता|खाना खाती|kha(?:ta|ti|te|na)?'],
  ['drink', 'drinks?|drank|drinking|पीता|पीती|पीना|pi(?:ta|ti|te|na)?'],
  ['sleep', 'sleeps?|slept|sleeping|dozes?|सोता|सोती|सोना|so(?:ta|ti|te|na)?'],
  ['clean', 'cleans?|cleaned|cleaning|washes?|washed|washing|sweeps?|sweeping|धोता|धोती|सफाई करता|सफाई करती|saaf karta|saaf karti|jhadu lagata|jhadu lagati'],
  ['cook', 'cooks?|cooked|cooking|bakes?|baked|baking|खाना बनाता|खाना बनाती|खाना पकाता|khana banata|khana banati'],
  ['draw', 'draws?|drew|drawing|paints?|painted|painting|चित्र बनाता|चित्र बनाती|रंग करता|rang bharta'],
  ['play', 'plays?|played|playing|खेलता|खेलती|खेलना|khel(?:ta|ti|te|na)?'],
];
const colorValues = {
  red: '#df5148', blue: '#4586d6', green: '#43a46e', yellow: '#e9ba38',
  purple: '#9c69c9', pink: '#e778a7', orange: '#ee8c38', white: '#e8e9e8',
  black: '#303443', brown: '#966044', golden: '#d9a936', silver: '#a6bac8',
  लाल: '#df5148', नीला: '#4586d6', हरा: '#43a46e', पीला: '#e9ba38',
  laal: '#df5148', neela: '#4586d6', neeli: '#4586d6', hara: '#43a46e', hari: '#43a46e',
  peela: '#e9ba38', peeli: '#e9ba38', kaala: '#303443', kaali: '#303443', safed: '#e8e9e8', gulabi: '#e778a7',
};
function matches(pattern, text) {
  const re = new RegExp('(?<![\\p{L}\\p{N}])(?:' + pattern + ')(?![\\p{L}\\p{N}])', 'giu');
  return [...text.matchAll(re)].map(m => ({ index: m.index, end: m.index + m[0].length, text: m[0] }));
}
function escapePattern(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function findColor(text, index) {
  if (index < 0) return '';
  const before = text.slice(Math.max(0, index - 24), index).toLowerCase();
  for (const [name, value] of Object.entries(colorValues)) {
    if (new RegExp('(?:^|[^\\p{L}])' + escapePattern(name) + '[\\s-]*$', 'iu').test(before)) return value;
  }
  return '';
}
function kindOf(text) {
  const found = subjects.flatMap(([kind, pattern]) => matches(pattern, text).map(m => ({ ...m, kind })))
    .sort((a, b) => a.index - b.index);
  return found[0]?.kind || 'person';
}
const environments = new Map();
export function environment(text) {
  if (environments.has(text)) return environments.get(text);
  const rules = [
    ['stairs', 'stairs?|staircase|stairway|stairwell|(?:climb|climbs|climbing|up|down)\\s+(?:the\\s+)?steps?|steps?\\s+(?:of|on|up|down)\\s+(?:the\\s+)?(?:stairs|staircase)|सीढ़ी|सीढ़ियाँ|सीढ़ियों|चौड़ी सीढ़ियाँ|seedhi|sidhiyan'],
    ['ladder', 'ladders?|लैडर'],
    ['space', 'outer space|space station|spacecraft|galaxy|planet|moon|अंतरिक्ष|ग्रह|चाँद|चांद'],
    ['interior', 'kitchen|bedroom|classroom|living room|laboratory|lab|office|room|रसोई|कमरा|कक्षा|प्रयोगशाला'],
    ['castle', 'castle|palace|महल|किला'], ['city', 'city|street|urban|town|शहर|सड़क|सड़क|shehar'],
    ['snow', 'snow|snowy|ice|glacier|बर्फ|हिमालय'], ['desert', 'desert|sand dunes?|रेगिस्तान|रेतीला'],
    ['water', 'ocean|sea|beach|river|lake|समुद्र|नदी|झील'],
    ['forest', 'forest|jungle|woods|जंगल|वन|jungle'], ['mountain', 'mountains?|hills?|पहाड़|पर्वत'],
  ];
  const result = rules.find(([, pattern]) => matches(pattern, text).length)?.[0] || 'land';
  if (environments.size >= 128) environments.clear();
  environments.set(text, result);
  return result;
}
export function planScene(scene, characters = [], previousEnvironment = 'land') {
  const text = String(scene.visual || scene.title || '');
  const actions = actionPatterns.flatMap(([kind, pattern]) => matches(pattern, text).map(m => ({ ...m, kind })));
  const found = subjects.flatMap(([kind, pattern]) => matches(pattern, text).map(m => ({ ...m, kind })))
    .sort((a, b) => a.index - b.index);
  const cast = [];
  for (const [index, person] of characters.slice(0, 6).entries()) {
    const named = person.name ? matches(escapePattern(person.name), text)[0] : null;
    const statedKind = named && found.find(item => item.index >= named.end &&
      /^\s*(?:is|as|the|a|an|,)?\s*(?:a|an|the)?\s*$/iu.test(text.slice(named.end, item.index)));
    const speaking = (scene.dialogue || []).some(d => String(d.character).toLowerCase() === String(person.name).toLowerCase());
    if (named || speaking) cast.push({ kind: statedKind?.kind || kindOf(person.description || ''), index: named?.index ?? 10000 + index,
      name: person.name, description: person.description || '', castIndex: index, color: findColor(text, named?.index ?? -100) });
  }
  const usedKinds = new Set();
  const entities = [...cast];
  const seen = new Set();
  for (const item of found) {
    const before = text.slice(Math.max(0, item.index - 18), item.index);
    if (/(?:no|without|बिना)\s+(?:any\s+)?$/iu.test(before)) continue;
    if (cast.some(c => c.index === item.index && c.name?.toLowerCase() === item.text.toLowerCase())) continue;
    const assigned = cast.find(c => c.kind === item.kind && !usedKinds.has(c));
    if (assigned) { usedKinds.add(assigned); seen.add(item.kind); if (assigned.index > 9999) assigned.index = item.index; continue; }
    if (item.kind === 'tree' && environment(text) === 'forest') continue;
    if (seen.has(item.kind) && !/(?:another|second|other|दूसर[ाीे])\s+(?:[\p{L}-]+\s+)?$/iu.test(before)) continue;
    seen.add(item.kind);
    const quantity = /(?:two|2|दो)\s+(?:[\p{L}-]+\s+)?$/iu.test(before) ? 2 :
      /(?:three|3|तीन)\s+(?:[\p{L}-]+\s+)?$/iu.test(before) ? 3 : 1;
    for (let n = 0; n < quantity; n++) entities.push({ ...item, color: findColor(text, item.index), copy: n });
  }
  entities.sort((a, b) => a.index - b.index);
  const selected = entities.slice(0, 8);
  const emotionTimeline = emotionTracks(text, selected);
  const assignedActions = new Map();
  const actors = selected.filter(entity => ['person','robot','cat','dog','rabbit','bird','fish','dragon'].includes(entity.kind));
  const actionClauses = clausesOf(text);
  for (const action of actions.sort((a, b) => a.index - b.index)) {
    const clause = actionClauses.find(item => action.index >= item.start && action.index <= item.end);
    const localActors = clause ? actors.filter(e => e.index >= clause.start && e.index < clause.end) : actors;
    const preceding = localActors.filter(e => e.index <= action.index);
    const owner = preceding.at(-1) || localActors.find(e => e.index > action.index) ||
      actors.filter(e => e.index <= action.index).at(-1);
    if (!owner) continue;
    const owners = [owner];
    const ownerIndex = selected.indexOf(owner);
    const earlier = selected[ownerIndex - 1];
    if (earlier && actors.includes(earlier) && /^\s*(?:and\s+(?:a|an|the|his|her)?|और|तथा)\s*$/iu.test(
      text.slice(earlier.index + (earlier.text?.length || earlier.name?.length || 0), owner.index)))
      owners.push(earlier);
    owners.forEach(e => {
      const list = assignedActions.get(e) || []; list.push({ kind: action.kind, index: action.index }); assignedActions.set(e, list);
    });
  }
  const detectedEnvironment = environment(text);
  const carriesScene = /^(?:(?:and then|then|next|after that|finally|फिर|इसके बाद)\s+)?(?:it|he|she|they|उसने|वह|वे)(?![\p{L}\p{N}])/iu.test(text.trim());
  const sceneEnvironment = detectedEnvironment === 'land' && carriesScene ? previousEnvironment : detectedEnvironment;
  const result = {
    // Carry the prior setting only for a clear follow-on action. Fresh scenes
    // without a place cue use the neutral field instead of inheriting old hills.
    environment: sceneEnvironment,
    night: /night|midnight|dark sky|रात|raat/iu.test(text),
    sunset: /sunset|dusk|evening|शाम|सूर्यास्त/iu.test(text),
    rain: /rain|storm|बारिश|वर्षा|baarish/iu.test(text),
    snow: /snow|snowy|बर्फ/iu.test(text),
    camera: String(scene.camera || ''),
    direction: /right\s+to\s+left|towards?\s+the\s+left|दाएँ से बाएँ/iu.test(text) ? -1 : 1,
    entities: selected.map((entity, i) => {
      const entityActions = assignedActions.get(entity) || [];
      const actionTimeline = entityActions.map((item, index) => ({
        kind: item.kind,
        at: entityActions.length === 1 ? 0.06 : 0.06 + index * (0.84 / entityActions.length),
      }));
      const around = text.slice(Math.max(0, entity.index - 15), Math.min(text.length, entity.index + 28));
      const side = /\b(left|बाएँ|बाईं)\b/iu.test(around) ? 0.23 : /\b(right|दाएँ|दाईं)\b/iu.test(around) ? 0.77 : null;
      const apparel = entity.kind === 'person' && new RegExp('(' + Object.keys(colorValues).map(escapePattern).join('|') +
        ')\\s+(?:dress|shirt|coat|jacket|sweater|kurta|sari|saree|कुर्ता|कपड़े)', 'iu')
        .exec((entity.description || '') + ' ' + text.slice(Math.max(0, entity.index-30), entity.index+70));
      const emotions = emotionTimeline.get(entity) || [];
      const climbing = entityActions.some(item => ['climb','descend'].includes(item.kind));
      return { ...entity, action: entityActions[0]?.kind || 'still', actionTimeline,
        gesture: entityActions.some(item => item.kind === 'wave') ? 'wave' : '',
        emotionTimeline: emotions, emotion: 'neutral',
        positioned: side !== null, x: side ?? (climbing && sceneEnvironment === 'stairs' ? 0.14 : selected.length === 1 ? 0.5 : 0.2 + 0.6 * i / (selected.length - 1)),
        color: entity.color || (apparel ? colorValues[apparel[1].toLowerCase()] : '') || findColor(entity.description || '', 0) ||
          Object.entries(colorValues).find(([name]) => matches(escapePattern(name), entity.description || '').length)?.[1] || '',
      };
    }),
  };
  const dialogue = scene.dialogue || [];
  result.entities.forEach(entity => {
    entity.speaking = Boolean(entity.name && dialogue.some(d =>
      String(d.character || '').toLowerCase() === entity.name.toLowerCase()));
    if (!['book','cup','laptop','flower','ball'].includes(entity.kind)) return;
    const holder = result.entities.find(other => {
      if (!['person','robot'].includes(other.kind) || other.index > entity.index) return false;
      return /hold(?:s|ing)?|carr(?:y|ies|ying)|reads?|drinks?|पकड़|लिए|हाथ में/iu
        .test(text.slice(other.index, entity.index));
    });
    if (holder) entity.heldBy = result.entities.indexOf(holder);
    else {
      const table = result.entities.find(other => other.kind === 'table');
      if (table && /\bon\b|on top|पर|ऊपर/iu.test(text.slice(Math.min(table.index, entity.index), Math.max(table.index, entity.index) + 12)))
        entity.onTable = result.entities.indexOf(table);
    }
  });
  const independent = result.entities.filter(e => e.heldBy === undefined && e.onTable === undefined);
  independent.forEach((entity, i) => {
    const usesStairs = entity.actionTimeline?.some(item => ['climb','descend'].includes(item.kind));
    if (!entity.positioned && !usesStairs) entity.x = independent.length === 1 ? .5 : .2 + .6*i/(independent.length-1);
  });
  return result;
}

export function planStory(scenes, characters = []) {
  const plans = [];
  scenes.forEach(scene => {
    const previous = plans.at(-1);
    const plan = planScene(scene, characters, previous?.environment || 'land');
    const text = String(scene.visual || '').trim();
    const pronoun = /^(?:(?:and then|then|next|after that|फिर|इसके बाद)\s+)?(?:it|he|she|they|वह|वे|उसने)(?![\p{L}\p{N}])/iu.test(text);
    const actorKinds = ['person','robot','cat','dog','rabbit','bird','fish','dragon','car','train','bicycle','boat','rocket'];
    if (pronoun && previous && !plan.entities.some(e => actorKinds.includes(e.kind))) {
      const actor = previous.entities.find(e => actorKinds.includes(e.kind));
      if (actor) {
        plan.entities.forEach(e => {
          if (e.heldBy !== undefined) e.heldBy++;
          if (e.onTable !== undefined) e.onTable++;
        });
        const action = actionPatterns.find(([, pattern]) => matches(pattern, text).length)?.[0] || 'still';
        let actorX = actor.x;
        for (const item of actor.actionTimeline || []) {
          if (item.kind === 'climb') actorX = .84;
          else if (item.kind === 'descend') actorX = .14;
          else if (['walk','run','fly','swim','drive','ride','crawl','slide','roll','dive','hop','dance','swing'].includes(item.kind))
            actorX += (item.kind === 'run' ? .24 : item.kind === 'fly' ? .28 : item.kind === 'dive' ? .22 : .18) * previous.direction;
        }
        actorX = Math.max(.09, Math.min(.91, actorX));
        plan.entities.unshift({ ...actor, index: 0, x: actorX, action, actionTimeline: action === 'still' ? [] : [{ kind: action, at: .06 }],
          speaking: false, heldBy: undefined, onTable: undefined });
      }
    }
    plans.push(plan);
  });
  return plans;
}
