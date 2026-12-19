let currentLanguage = 'en';
const originalText = new WeakMap();

const hindi = new Map(Object.entries({
  'PROJECT SETUP': 'कहानी की तैयारी',
  Workspace: 'वर्कस्पेस',
  'New project': 'नई कहानी',
  'Animation style': 'ऐनिमेशन का अंदाज़',
  'Choose a visual direction': 'कहानी का लुक चुनें',
  Language: 'भाषा',
  'Set dialogue language': 'संवाद की भाषा चुनें',
  Duration: 'अवधि',
  'Choose the running time': 'वीडियो की अवधि चुनें',
  'Story prompt': 'कहानी का आइडिया',
  'Describe your idea': 'अपना आइडिया बताएं',
  Characters: 'पात्र',
  'Create your cast': 'अपने किरदार बनाएं',
  Dialogue: 'संवाद',
  'Write or suggest lines': 'संवाद लिखें या सुझाव लें',
  'Story review': 'कहानी की समीक्षा',
  'Read and export': 'देखें और डाउनलोड करें',
  'Studio ready': 'स्टूडियो तैयार',
  'Checking story engine…': 'कहानी सहायक जाँच रहे हैं…',
  'Saved locally': 'डिवाइस पर सेव',
  'Session only': 'इस सत्र में सेव',
  'Choose an animation style': 'अपनी कहानी का लुक चुनें',
  'How should your story look on screen? Select a visual direction to begin.': 'स्क्रीन पर आपकी कहानी कैसी दिखे? शुरू करने के लिए एक अंदाज़ चुनें।',
  'Pixar inspired characters and playful worlds': 'रंगीन किरदार और खेलती हुई दुनिया',
  'Realistic materials and dramatic lighting': 'वास्तविक बनावट और सिनेमाई रोशनी',
  'Disney inspired settings and soft, rich colors': 'कहानी जैसी दुनिया और मुलायम रंग',
  'Illustrated frames and expressive motion': 'चित्रों जैसे फ्रेम और भावपूर्ण गति',
  'What language should the characters speak?': 'किरदार किस भाषा में बोलें?',
  'Choose the language for your story and dialogue.': 'कहानी और संवाद की भाषा चुनें।',
  'English story and dialogue': 'अंग्रेज़ी कहानी और संवाद',
  'हिंदी में कहानी और संवाद': 'हिंदी कहानी और संवाद',
  'How long is your story?': 'आपकी कहानी कितनी लंबी हो?',
  'Choose a target duration for the scene plan.': 'सीन की कुल अवधि चुनें।',
  '15 seconds': '15 सेकंड',
  '30 seconds': '30 सेकंड',
  '1 minute': '1 मिनट',
  '2 minutes': '2 मिनट',
  'A quick scene': 'एक छोटा सीन',
  'A short story': 'छोटी कहानी',
  'A fuller narrative': 'थोड़ी विस्तार वाली कहानी',
  'A longer sequence': 'लंबी कहानी',
  'Tell us your story idea': 'अपनी कहानी का आइडिया बताएं',
  'Describe the world, the conflict and the ending if you have one in mind.': 'कहानी की दुनिया, समस्या और अंत लिखें। जो सोचा है, अपनी भाषा में बताएं।',
  'You can write in Hindi or English.': 'हिंदी, अंग्रेज़ी या दोनों मिलाकर लिखें।',
  'Use example': 'उदाहरण भरें',
  'Scene planning': 'सीन बनाने का तरीका',
  'Follow my prompt · free, local': 'मेरे आइडिया के अनुसार · मुफ़्त',
  'AI-assisted story planning': 'AI से कहानी को विस्तार दें',
  'Local planning keeps your wording and uses your written dialogue. AI planning can suggest new scenes and lines.': 'मुफ़्त तरीका आपके लिखे शब्द और संवाद जस के तस रखता है। AI तरीका सीन और संवाद सुझा सकता है।',
  'Use online references': 'ऑनलाइन जानकारी देखें',
  'Find background information for the story. Sources are shown in the review.': 'कहानी के विषय की जानकारी खोजें। स्रोत समीक्षा में दिखेंगे।',
  'Research topic (optional)': 'किस विषय पर खोजें? (ज़रूरी नहीं)',
  'e.g. Himalayan mountain villages': 'जैसे: हिमालय के पहाड़ी गाँव',
  'Leave blank to search using the story prompt.': 'खाली छोड़ें तो कहानी के आइडिया से खोज होगी।',
  'Number of characters': 'किरदारों की संख्या',
  'Who is in the story?': 'कहानी में कौन-कौन है?',
  'Set the number of characters and describe each one. Give every character a unique name.': 'किरदारों की संख्या चुनें और हर एक का हुलिया बताएं। सबके नाम अलग रखें।',
  Name: 'नाम',
  'Appearance and personality': 'दिखावट और स्वभाव',
  'Voice direction (optional)': 'आवाज़ कैसी हो? (ज़रूरी नहीं)',
  'Character reference image (optional)': 'किरदार की तस्वीर (ज़रूरी नहीं)',
  'e.g. Mira': 'जैसे: मीरा',
  'Outfit, age, personality, distinctive features': 'कपड़े, उम्र, स्वभाव और पहचानने वाली बातें',
  'e.g. warm, calm, youthful': 'जैसे: शांत, अपनापन भरी, युवा',
  'Up to three images. Free animation uses the character description. Reference images are available to the paid video mode.': 'तीन तस्वीरें तक जोड़ें। मुफ़्त ऐनिमेशन लिखे हुए हुलिए का इस्तेमाल करता है। तस्वीरें paid video mode में काम आती हैं।',
  Remove: 'हटाएं',
  'What should they say?': 'किरदार क्या कहें?',
  'Write lines for each character or leave the fields blank for suggested dialogue.': 'हर किरदार के संवाद लिखें। खाली छोड़ेंगे तो सुझाव मिलेंगे।',
  'Write lines or leave blank': 'संवाद लिखें या खाली छोड़ें',
  'Story generation creates a scene plan with dialogue and camera direction. Voice direction is saved with the cast.': 'कहानी बनने पर सीन, संवाद और कैमरा दिशा मिलती है। किरदार की आवाज़ का अंदाज़ भी सेव रहता है।',
  'Your story plan': 'आपकी कहानी',
  'Generate a story to see the scene plan.': 'सीन देखने के लिए कहानी बनाएं।',
  'Edit any scene or dialogue before exporting your plan.': 'डाउनलोड से पहले हर सीन और संवाद बदल सकते हैं।',
  'Visual direction': 'सीन में क्या दिखेगा',
  Camera: 'कैमरा',
  Sound: 'आवाज़ और माहौल',
  'Online references': 'ऑनलाइन स्रोत',
  Back: 'पीछे',
  Continue: 'आगे बढ़ें',
  'Generate story': 'कहानी बनाएं',
  'Generating…': 'बना रहे हैं…',
  'Export plan': 'कहानी डाउनलोड करें',
  'Start a new project': 'नई कहानी शुरू करें',
  'Start a new project?': 'नई कहानी शुरू करें?',
  'Your current draft is saved only in this browser. Starting over will replace it.': 'आपकी अधूरी कहानी इसी ब्राउज़र में सेव है। नई कहानी शुरू करने पर यह बदल जाएगी।',
  'Keep draft': 'मौजूदा कहानी रखें',
  'Start over': 'नई कहानी शुरू करें',
  'Revise this scene': 'इस सीन को सुधारें',
  'Describe what you want to change. This uses the configured AI writing service.': 'बताएं कि क्या बदलना है। इसके लिए AI लेखन सेवा इस्तेमाल होगी।',
  Direction: 'बदलाव',
  'Make the scene more tense and shorten the dialogue.': 'सीन में थोड़ा तनाव बढ़ाएं और संवाद छोटा करें।',
  'Revise scene': 'सीन सुधारें',
  'Start video rendering?': 'वीडियो बनाना शुरू करें?',
  'Rendering may take several minutes. Keep this project open to follow progress, or return to this browser draft later.': 'वीडियो बनने में कुछ मिनट लग सकते हैं। प्रगति देखने के लिए यह टैब खुला रखें।',
  'Confirm render': 'वीडियो बनाएं',
  'Render your animation': 'अपना ऐनिमेशन बनाएं',
  'Choose a rendering mode. Every finished film can be played here, downloaded and shared.': 'वीडियो बनाने का तरीका चुनें। तैयार वीडियो यहीं देखें, डाउनलोड करें या शेयर करें।',
  'Free animation': 'मुफ़्त ऐनिमेशन',
  'Illustrated scenes and synthetic voices in your browser': 'ब्राउज़र में चित्रों जैसे सीन और कंप्यूटर आवाज़',
  'Own GPU · Wan': 'अपना GPU · Wan',
  'Self-hosted AI video': 'अपने GPU पर AI वीडियो',
  'GPU worker connection required': 'GPU worker जोड़ना ज़रूरी है',
  'Gemini · paid': 'Gemini · भुगतान वाला',
  'Uses your Gemini API quota and billing': 'आपकी Gemini API सीमा और बिलिंग इस्तेमाल होगी',
  'API key required': 'API key ज़रूरी है',
  'Generate free video': 'मुफ़्त वीडियो बनाएं',
  'Preview storyboard': 'स्टोरीबोर्ड देखें',
  'Copy link': 'लिंक कॉपी करें',
  Share: 'शेयर करें',
  Download: 'डाउनलोड',
  'Create link & copy': 'लिंक बनाएं और कॉपी करें',
  'Create link, then share': 'शेयर लिंक बनाएं',
  'Link ready. Tap Share again to choose an app.': 'लिंक तैयार है। ऐप चुनने के लिए फिर से शेयर दबाएं।',
  'Creating a share link uploads this video. Anyone with the link can watch and download it.': 'शेयर लिंक बनाने पर वीडियो अपलोड होगा। लिंक वाला कोई भी व्यक्ति इसे देख और डाउनलोड कर सकेगा।',
  'Share link copied.': 'शेयर लिंक कॉपी हो गया।',
  'Tap the link, then copy it.': 'लिंक पर टैप करके कॉपी करें।',
  'Publish this video to the studio? Anyone with the link can watch and download it.': 'वीडियो शेयर करने पर लिंक वाला कोई भी व्यक्ति इसे देख और डाउनलोड कर सकेगा। आगे बढ़ें?',
  'Create share link': 'शेयर लिंक बनाएं',
  Cancel: 'रद्द करें',
  'Film player': 'वीडियो प्लेयर',
  'The studio could not reach its backend. Please try again.': 'स्टूडियो सर्वर से जुड़ नहीं पाया। फिर कोशिश करें।',
  'The request took too long. Your draft is saved; please try again.': 'अनुरोध में ज़्यादा समय लगा। आपका ड्राफ़्ट सेव है; फिर कोशिश करें।',
  'Story generation could not finish. Your draft is saved. Please try again.': 'कहानी अभी पूरी नहीं बन पाई। आपका ड्राफ्ट सेव है। फिर कोशिश करें।',
  'AI planning was unavailable. A local prompt-first plan was created without online references.': 'AI कहानी सहायक अभी उपलब्ध नहीं था। आपके लिखे आइडिया से एक बेसिक सीन-प्लान बना दिया है।',
  'CHARACTER BIBLE': 'किरदारों की जानकारी',
  'Visual references carried through the story': 'हर सीन में किरदारों का हुलिया इसी जानकारी से लिया जाएगा।',
  'Add a visual description in Characters': 'Characters में किरदार का हुलिया जोड़ें',
  'Scene timeline': 'सीन टाइमलाइन',
  'character': 'किरदार',
  'characters': 'किरदार',
  'Camera direction · optional': 'कैमरा दिशा · ज़रूरी नहीं',
  'Camera direction': 'कैमरा दिशा',
  'Follow prompt · steady': 'प्रॉम्प्ट का पालन करें · स्थिर',
  'Wide shot': 'वाइड शॉट',
  'Medium shot': 'मीडियम शॉट',
  'Close-up': 'क्लोज़-अप',
  'Tracking shot': 'ट्रैकिंग शॉट',
  'Overhead shot': 'ऊपर से शॉट',
  'Slow push-in': 'धीरे से पास आएँ',
  'Pan left': 'कैमरा बाएँ घुमाएँ',
  'Pan right': 'कैमरा दाएँ घुमाएँ',
  'STORY ORBIT': 'कहानी की कक्षा',
  'Scroll to move through your story': 'कहानी के साथ आगे बढ़ने के लिए स्क्रॉल करें',
  'Story title': 'कहानी का नाम',
  Synopsis: 'कहानी का सार',
  'FILM PRODUCTION': 'वीडियो प्रोडक्शन',
  'PROMPT-FIRST · LOCAL · ENGLISH': 'प्रॉम्प्ट-फर्स्ट · लोकल · अंग्रेज़ी',
  'Prompt-first · local': 'प्रॉम्प्ट-फर्स्ट · लोकल',
  'Film production': 'वीडियो प्रोडक्शन',
  English: 'अंग्रेज़ी',
  Hindi: 'हिंदी',
  'Free mode draws supported subjects and actions as 2D animation on this device. Complex details and reference photos may differ. Voices are synthetic.': 'मुफ़्त मोड इस डिवाइस पर चुने हुए पात्रों और गतिविधियों का 2D ऐनिमेशन बनाता है। बहुत बारीकियाँ और reference photos अलग दिख सकते हैं। आवाज़ें कंप्यूटर से बनती हैं।',
  'Include Hindi or English dialogue voices': 'हिंदी या अंग्रेज़ी संवाद की कंप्यूटर आवाज़ शामिल करें',
  'Include scene ambience when available': 'जहाँ उपलब्ध हो, सीन का माहौल और बैकग्राउंड आवाज़ जोड़ें',
  'AI story engine connected': 'AI कहानी सहायक जुड़ा है',
  'Story planner · AI key optional': 'कहानी सहायक · AI key ज़रूरी नहीं',
  'Story engine unavailable': 'कहानी सहायक उपलब्ध नहीं है',
  'English story and dialogue': 'अंग्रेज़ी कहानी और संवाद',
  'Hindi story and dialogue': 'हिंदी कहानी और संवाद',
  'Write or suggest lines': 'संवाद लिखें या सुझाव लें',
  'Voice · ': 'आवाज़ · ',
  'LIVE CANVAS': 'लाइव कैनवास',
  'SCROLL TO TRAVEL THROUGH YOUR FILM': 'अपनी फ़िल्म में आगे बढ़ने के लिए स्क्रॉल करें',
  'KATHAVERSE · CREATIVE STUDIO': 'कथावर्स · क्रिएटिव स्टूडियो',
  'Make a world. Then make it move.': 'अपनी दुनिया रचें। फिर उसे चलाएँ।',
  'Shape the look, characters and dialogue in one living workspace. Scroll through the story, direct each scene, then render a film.': 'एक ही वर्कस्पेस में लुक, किरदार और संवाद तय करें। कहानी में स्क्रॉल करें, हर सीन निर्देशित करें और फिर वीडियो बनाएं।',
  'Pick your visual direction': 'अपनी कहानी का लुक चुनें',
  'Language not set': 'भाषा नहीं चुनी',
  'Duration not set': 'अवधि नहीं चुनी',
  'Shape your story': 'कहानी शुरू करें',
  'All story details are ready': 'कहानी की जानकारी तैयार है',
  'Draft saves on this device': 'ड्राफ़्ट इसी डिवाइस पर सेव है',
  'Open render controls': 'वीडियो बनाने के विकल्प खोलें',
  'Complete the highlighted story details first.': 'पहले कहानी की ज़रूरी जानकारी पूरी करें।',
}));

const originalAttributes = new WeakMap();

export function setUILanguage(value) {
  currentLanguage = value === 'hi' ? 'hi' : 'en';
  document.documentElement.lang = currentLanguage;
  document.querySelectorAll('[data-ui-language]').forEach(button => {
    const selected = button.dataset.uiLanguage === currentLanguage;
    button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('selected', selected);
  });
}

export function uiText(english, hindiText) {
  return currentLanguage === 'hi' ? hindiText : english;
}

function translate(value) {
  if (currentLanguage !== 'hi') return value;
  const match = value.trim();
  if (hindi.has(match)) return value.replace(match, hindi.get(match));
  if (match.startsWith('Voice · ')) return value.replace('Voice · ', 'आवाज़ · ');
  let result = match.match(/^Character (\d+)$/);
  if (result) return value.replace(match, 'किरदार ' + result[1]);
  result = match.match(/^Scene (\d+) · (\d+) sec$/i);
  if (result) return value.replace(match, 'सीन ' + result[1] + ' · ' + result[2] + ' सेकंड');
  result = match.match(/^(\d+) \/ (\d+) · STORY REVIEW$/i);
  if (result) return value.replace(match, result[1] + ' / ' + result[2] + ' · कहानी की समीक्षा');
  result = match.match(/^Step (\d+) of (\d+)$/);
  if (result) return value.replace(match, 'कदम ' + result[1] + ' / ' + result[2]);
  result = match.match(/^Shot (\d+)$/i);
  if (result) return value.replace(match, 'शॉट ' + result[1]);
  result = match.match(/^Jump to scene (\d+)$/);
  if (result) return value.replace(match, 'सीन ' + result[1] + ' पर जाएँ');
  return value;
}

export function localize(root = document) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent || parent.closest('script,style,textarea,input,[contenteditable="true"],[data-no-translate]')) continue;
    if (!originalText.has(node)) originalText.set(node, node.nodeValue || '');
    node.nodeValue = translate(originalText.get(node));
  }
  const elements = root.querySelectorAll ? [root, ...root.querySelectorAll('[placeholder],[aria-label],[title]')] : [];
  for (const element of elements) {
    if (!element?.getAttribute) continue;
    let saved = originalAttributes.get(element);
    if (!saved) { saved = new Map(); originalAttributes.set(element, saved); }
    for (const attribute of ['placeholder', 'aria-label', 'title']) {
      if (!element.hasAttribute(attribute)) continue;
      if (!saved.has(attribute)) saved.set(attribute, element.getAttribute(attribute));
      element.setAttribute(attribute, translate(saved.get(attribute)));
    }
  }
}
