const WHATSAPP_TEMPLATES: Record<
    string,
    (elderName: string, topic: string, url: string) => string
> = {
    "hi-IN": (name, topic, url) =>
        `नमस्ते ${name}, मैंने आपके लिए SunoNa पर एक छोटी सी याद साझा करने का लिंक बनाया है ("${topic}")। बस इस लिंक को खोलें और माइक बटन दबाकर अपनी कहानी सुनाएं:\n\n${url}`,
    "bn-IN": (name, topic, url) =>
        `নমস্কার ${name}, আপনার "${topic}" নিয়ে একটি স্মৃতি সংরক্ষণ করার জন্য SunoNa-তে এই লিংকটি তৈরি করেছি। লিংকটি খুলে মাইক বোতামে চাপ দিয়ে আপনার গল্প বলুন:\n\n${url}`,
    "ta-IN": (name, topic, url) =>
        `வணக்கம் ${name}, "${topic}" பற்றிய உங்கள் நினைவுகளைப் பதிவு செய்ய SunoNa-வில் இந்த இணைப்பை உருவாக்கியுள்ளேன். இதைத் திறந்து மைக் பொத்தானை அழுத்திப் பேசுங்கள்:\n\n${url}`,
    "te-IN": (name, topic, url) =>
        `నమస్కారం ${name}, "${topic}" గురించి మీ జ్ఞాపకాలను భద్రపరచడానికి SunoNa లో ఈ లింక్ తయారు చేశాను. దీనిని తెరిచి మైక్ బటన్ నొక్కి మీ కథ చెప్పండి:\n\n${url}`,
    "mr-IN": (name, topic, url) =>
        `नमस्कार ${name}, "${topic}" बद्दलची तुमची आठवण जपण्यासाठी मी SunoNa वर ही लिंक तयार केली आहे. लिंक उघडून माइक बटण दाबा आणि तुमची गोष्ट सांगा:\n\n${url}`,
    "gu-IN": (name, topic, url) =>
        `નમસ્તે ${name}, "${topic}" વિશેની તમારી યાદો સાચવવા માટે મેં SunoNa પર આ લિંક બનાવી છે. લિંક ખોલીને માઇક બટન દબાવો અને તમારી વાત કહો:\n\n${url}`,
    "kn-IN": (name, topic, url) =>
        `ನಮಸ್ಕಾರ ${name}, "${topic}" ಕುರಿತು ನಿಮ್ಮ ನೆನಪುಗಳನ್ನು ಉಳಿಸಲು SunoNa ನಲ್ಲಿ ಈ ಲಿಂಕ್ ಮಾಡಿದ್ದೇನೆ. ಇದನ್ನು ತೆರೆದು ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ ನಿಮ್ಮ ಕಥೆ ಹೇಳಿ:\n\n${url}`,
    "ml-IN": (name, topic, url) =>
        `നമസ്കാരം ${name}, "${topic}" എന്നതിനെക്കുറിച്ചുള്ള നിങ്ങളുടെ ഓർമ്മകൾ സൂക്ഷിക്കാൻ SunoNa-യിൽ ഈ ലിങ്ക് തയ്യാറാക്കിയിട്ടുണ്ട്. ഇത് തുറന്ന് മൈക്ക് ബട്ടൺ അമർത്തി സംസാരിക്കൂ:\n\n${url}`,
    "pa-IN": (name, topic, url) =>
        `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${name}, "${topic}" ਬਾਰੇ ਤੁਹਾਡੀਆਂ ਯਾਦਾਂ ਸੰਭਾਲਣ ਲਈ ਮੈਂ SunoNa 'ਤੇ ਇਹ ਲਿੰਕ ਬਣਾਇਆ ਹੈ। ਲਿੰਕ ਖੋਲ੍ਹੋ ਅਤੇ ਮਾਈਕ ਬਟਨ ਦਬਾ ਕੇ ਆਪਣੀ ਕਹਾਣੀ ਸੁਣਾਓ:\n\n${url}`,
    "od-IN": (name, topic, url) =>
        `ନମସ୍କାର ${name}, "${topic}" ବିଷୟରେ ଆପଣଙ୍କ ସ୍ମୃତି ସାଇତି ରଖିବା ପାଇଁ SunoNa ରେ ଏହି ଲିଙ୍କ୍ ତିଆରି କରିଛି। ଲିଙ୍କ୍ ଖୋଲି ମାଇକ୍ ବଟନ୍ ଦବାଇ ଆପଣଙ୍କ କାହାଣୀ କୁହନ୍ତୁ:\n\n${url}`,
};

export function buildWhatsAppShareUrl({
    elderName,
    promptTopic,
    languageCode,
    magicLink,
}: {
    elderName: string;
    promptTopic: string;
    languageCode: string;
    magicLink: string;
}): string {
    const formatter = WHATSAPP_TEMPLATES[languageCode];
    const message = formatter
        ? formatter(elderName, promptTopic, magicLink)
        : `Hi ${elderName}, I created a SunoNa link for you to share your story about "${promptTopic}". Just tap the link and press the microphone button to speak:\n\n${magicLink}`;

    return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
const FOLLOW_UP_RELATION_TERMS: Record<string, string> = {
    brother: "Bhaiya",
    sister: "Didi",
};

function getFollowUpGreetingName(elderName: string): string {
    const mapped = FOLLOW_UP_RELATION_TERMS[elderName.trim().toLowerCase()];
    return mapped ?? elderName;
}

export function buildFollowUpWhatsAppUrl({
    elderName,
    storyTitle,
    shareUrl,
}: {
    elderName: string;
    storyTitle: string;
    shareUrl?: string;
}): string {
    const greetingName = getFollowUpGreetingName(elderName);
    const body = `Hi ${greetingName}, I just listened to your story "${storyTitle}" on SunoNa and loved hearing your voice! Are you free for a quick call later so you can tell me more?`;

    const message = shareUrl ? `${body}\n\nListen here: ${shareUrl}` : body;

    return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildStarterWhatsAppUrl({
    elderName,
    starter,
    shareUrl,
}: {
    elderName: string;
    starter: string;
    shareUrl?: string;
}): string {
    const greetingName = getFollowUpGreetingName(elderName);
    const body = `Hi ${greetingName}, I'd love to catch up soon and ask you: ${starter}`;
    const message = shareUrl ? `${body}\n\nListen here: ${shareUrl}` : body;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
