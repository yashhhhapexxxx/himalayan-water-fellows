import type { CatalogEntry } from "../types";

// Order and English wording follow ARCHITECTURE-FRONTEND.md, Part 2. Hindi is a draft for review.
const rows: [slug: string, en: string, hi: string, questionEn: string, questionHi: string][] = [
  ["01-raindrop", "The Journey of a Raindrop", "बारिश की एक बूँद का सफ़र", "Where does rainwater go after it falls on a mountain?", "पहाड़ पर गिरने के बाद बारिश का पानी कहाँ जाता है?"],
  ["02-hillside-springs", "Why Do Springs Appear on Hillsides?", "पहाड़ी ढलानों पर झरने क्यों फूटते हैं?", "Why does water emerge from the side of a mountain?", "पहाड़ की ढलान से पानी क्यों निकलता है?"],
  ["03-year-round-spring", "Why Does One Spring Flow Throughout the Year?", "कोई झरना साल भर क्यों बहता है?", "Why do some springs keep flowing while others weaken or dry?", "कुछ झरने बहते रहते हैं और कुछ कमज़ोर या सूखे क्यों हो जाते हैं?"],
  ["04-beneath-our-feet", "What Happens Beneath Our Feet?", "हमारे पैरों के नीचे क्या होता है?", "Is the ground solid everywhere?", "क्या ज़मीन हर जगह ठोस होती है?"],
  ["05-springshed", "The Springshed: the Hidden Area That Feeds a Spring", "स्प्रिंगशेड: झरने को पानी देने वाला छिपा इलाका", "Does a spring get water only from the land around it?", "क्या झरने को पानी सिर्फ़ आसपास की ज़मीन से मिलता है?"],
  ["06-forests-soil", "Forests, Soil and Water", "जंगल, मिट्टी और पानी", "Does a forest help conserve water?", "क्या जंगल पानी बचाने में मदद करता है?"],
  ["07-clear-water", "Is Clear Water Always Safe to Drink?", "क्या साफ़ दिखने वाला पानी हमेशा पीने लायक होता है?", "Can we judge drinking water by looking?", "क्या हम देखकर पीने के पानी को परख सकते हैं?"],
  ["08-water-we-use", "Understanding the Water We Use", "हम जो पानी इस्तेमाल करते हैं, उसे समझना", "Where does household water come from and go?", "घर का पानी कहाँ से आता है और कहाँ जाता है?"],
  ["09-streams-rise", "Why Do Streams Rise Suddenly After Rain?", "बारिश के बाद धाराएँ अचानक क्यों चढ़ जाती हैं?", "Why can a stream rise so quickly?", "धारा का पानी इतनी जल्दी क्यों बढ़ सकता है?"],
  ["10-help-water-enter", "Can We Help Rainwater Enter the Ground?", "क्या हम बारिश के पानी को ज़मीन में जाने में मदद कर सकते हैं?", "Can the land let more rain in?", "क्या ज़मीन ज़्यादा बारिश सोख सकती है?"],
  ["11-village-landscape", "Exploring Our Village Through a Digital Landscape", "डिजिटल नक्शे से अपने गाँव को जानना", "What water sources and features surround our village?", "हमारे गाँव के आसपास कौन-से जल स्रोत और जगहें हैं?"],
  ["12-water-story", "Our Village Water Story", "हमारे गाँव के पानी की कहानी", "How does water connect land, homes and community?", "पानी ज़मीन, घरों और समुदाय को कैसे जोड़ता है?"],
  ["13-recharge", "Rainfall, Runoff and Groundwater Recharge", "वर्षा, अपवाह और भूजल पुनर्भरण", "How does rainfall become runoff or recharge?", "बारिश अपवाह या पुनर्भरण कैसे बनती है?"],
  ["14-rock-layers", "How Rock Layers and Cracks Control Springs", "चट्टानों की परतें और दरारें झरनों को कैसे नियंत्रित करती हैं", "How can rock layers and connected cracks guide groundwater?", "चट्टानों की परतें और जुड़ी दरारें भूजल को कैसे राह दिखा सकती हैं?"],
  ["15-spring-flow", "Why Does Spring Flow Change?", "झरने का बहाव क्यों बदलता है?", "Why can a spring keep flowing after rain stops?", "बारिश रुकने के बाद भी झरना कैसे बहता रह सकता है?"],
  ["16-porosity-permeability", "Porosity and Permeability", "सरंध्रता और पारगम्यता", "What is the difference between holding water and letting it move?", "पानी को रोककर रखने और उसे बहने देने में क्या फ़र्क है?"],
  ["17-understanding-springshed", "Understanding a Springshed", "स्प्रिंगशेड को समझना", "How can we identify the area that may feed a spring?", "झरने को पानी देने वाले संभावित इलाके को हम कैसे पहचानें?"],
  ["18-land-use", "Land Use and Water Movement", "भूमि उपयोग और पानी की चाल", "How do land cover and soil affect runoff and erosion?", "ज़मीन के आवरण और मिट्टी का अपवाह और कटाव पर क्या असर होता है?"],
  ["19-water-tests", "Basic Water-Quality Tests", "पानी की गुणवत्ता की बुनियादी जाँच", "What do basic tests tell us, and not tell us?", "बुनियादी जाँच हमें क्या बताती है, और क्या नहीं?"],
  ["20-streams-catchments", "Streams and Catchments", "धाराएँ और जलग्रहण क्षेत्र", "How does rain from the land reach a stream?", "ज़मीन पर गिरी बारिश धारा तक कैसे पहुँचती है?"],
  ["21-recharge-sites", "Where Could We Encourage Groundwater Recharge?", "भूजल पुनर्भरण को कहाँ बढ़ावा दिया जा सकता है?", "Which places may be worth investigating?", "किन जगहों की जाँच करना उपयोगी हो सकता है?"],
  ["22-recharge-structures", "Choosing the Right Recharge Structure", "सही पुनर्भरण संरचना चुनना", "Why do different places need different measures?", "अलग-अलग जगहों को अलग-अलग उपाय क्यों चाहिए?"],
  ["23-maps-monitoring", "Reading Maps and Monitoring Water Sources", "नक्शे पढ़ना और जल स्रोतों की निगरानी", "How does an observation become useful information?", "एक अवलोकन उपयोगी जानकारी कैसे बनता है?"],
  ["24-village-plan", "From Water Observations to a Village Water Plan", "पानी के अवलोकन से गाँव की जल योजना तक", "How can observations help a village decide what to do next?", "अवलोकन गाँव को अगला कदम तय करने में कैसे मदद कर सकते हैं?"],
  ["25-field-investigation", "Spring Investigation in the Field", "मौके पर झरने की जाँच", "What should we observe and record at a spring?", "झरने पर हमें क्या देखना और दर्ज करना चाहिए?"],
  ["26-protecting-springs", "Protecting Springs and Their Water Quality", "झरनों और उनके पानी की गुणवत्ता की रक्षा", "How can activities near a spring affect its water?", "झरने के पास की गतिविधियाँ उसके पानी पर कैसे असर डाल सकती हैं?"],
];

export const catalog: CatalogEntry[] = rows.map(([slug, en, hi, questionEn, questionHi], i) => ({
  number: i + 1,
  slug,
  phase: i < 12 ? 1 : 2,
  title: { en, hi },
  question: { en: questionEn, hi: questionHi },
}));
