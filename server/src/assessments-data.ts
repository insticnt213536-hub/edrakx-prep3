/* كتب التقييمات — «الأداءات والتقييمات» الرسمية من وزارة التربية والتعليم،
   الصف الثالث الإعدادي، الترم الأول 2026/2027 (مكتبة الوزارة الإلكترونية).
   الأسئلة مكتوبة نصيًا من الكتب الرسمية نفسها، والإجابات النموذجية محفوظة
   على السيرفر ولا تصل للطالب قبل ما يحل ويأكد. اتحققنا من روابط الكتب
   الرسمية يوم 31 ديسمبر 2026؛ باقي المواد لسه ما اتكتبتش نصيًا هنا. */

export interface AssessQuestion {
  id: string;
  lesson: string;
  text: string;
  options: string[] | null; // null = سؤال مكتوب/مقالي
  correct: number; // -1 للمكتوب
  modelAnswer: string;
  explanation: string;
}

export interface AssessBook {
  subjectId: string;
  name: string;
  icon: string;
  color: string;
  officialUrl: string; // "" لو الرابط الرسمي لسه مش مؤكد
  questions: AssessQuestion[];
}

const BASE =
  "https://elearnningcontent.blob.core.windows.net/elearnningcontent/2026_2027/Prepratory/Prepratory3/Term1/Book_of_Performance_and_Evaluations";

const w = (id: string, lesson: string, text: string, modelAnswer: string): AssessQuestion =>
  ({ id, lesson, text, options: null, correct: -1, modelAnswer, explanation: modelAnswer });
const mcq = (id: string, lesson: string, text: string, options: string[],
  correct: number, explanation: string): AssessQuestion =>
  ({ id, lesson, text, options, correct, modelAnswer: options[correct] ?? "", explanation });

export const ASSESSMENT_BOOKS: AssessBook[] = [
  {
    subjectId: "social", name: "الدراسات الاجتماعية", icon: "social", color: "#ffb020",
    officialUrl: `${BASE}/Social_PRP3_t1_Assmt.pdf`,
    questions: [
      w("soc-a1", "الوحدة الأولى: قارات العالم الجديد",
        "ما القارة التي تحتل المرتبة الخامسة عالميًا من حيث المساحة؟",
        "قارة أنتاركتيكا (القارة القطبية الجنوبية) هي الخامسة عالميًا من حيث المساحة، بعد آسيا وأفريقيا وأمريكا الشمالية وأمريكا الجنوبية."),
      w("soc-a2", "الوحدة الأولى: قارات العالم الجديد",
        "كم تبلغ مساحة القارة القطبية الجنوبية (أنتاركتيكا)؟",
        "تبلغ مساحة أنتاركتيكا نحو 14 مليون كيلومتر مربع تقريبًا."),
      w("soc-a3", "الوحدة الأولى: قارات العالم الجديد",
        "ما أصغر قارات العالم من حيث المساحة؟",
        "قارة أستراليا هي أصغر قارات العالم من حيث المساحة."),
      w("soc-a4", "الوحدة الأولى: قارات العالم الجديد",
        "كم تبلغ مساحة قارة أستراليا؟ وما ترتيبها بين قارات العالم من حيث المساحة؟",
        "مساحة أستراليا نحو 7.7 مليون كيلومتر مربع، وهي السابعة والأخيرة بين قارات العالم من حيث المساحة."),
      w("soc-a5", "الوحدة الأولى: قارات العالم الجديد",
        "كم تبلغ مساحة قارة أمريكا الجنوبية؟ وما ترتيبها بين قارات العالم من حيث المساحة؟",
        "مساحة أمريكا الجنوبية نحو 17.8 مليون كيلومتر مربع، وهي الرابعة عالميًا من حيث المساحة."),
      w("soc-a6", "الوحدة الأولى: الموقع الجغرافي والفلكي",
        "حدّد الموقع الجغرافي لقارة أستراليا، وفي أي نصف من الكرة الأرضية تقع؟",
        "تقع أستراليا في نصف الكرة الجنوبي والشرقي، يحيط بها المحيط الهادي من الشرق والمحيط الهندي من الغرب والجنوب، وتقع جنوب شرق آسيا."),
      w("soc-a7", "الوحدة الأولى: الموقع الجغرافي والفلكي",
        "قارن بين قارتي أمريكا الشمالية وأمريكا الجنوبية من حيث الموقع الفلكي.",
        "أمريكا الشمالية تقع بالكامل في نصف الكرة الشمالي بين دائرتي عرض 7° و83° شمالًا تقريبًا، بينما أمريكا الجنوبية يمر بها خط الاستواء فتقع معظمها في نصف الكرة الجنوبي بين 12° شمالًا و56° جنوبًا تقريبًا."),
      w("soc-a8", "الوحدة الأولى: الموقع الجغرافي والفلكي",
        "في أي نصف من الكرة الأرضية تقع قارة أمريكا الشمالية وفقًا لدوائر العرض؟",
        "تقع أمريكا الشمالية بالكامل في نصف الكرة الشمالي، لأنها تقع شمال خط الاستواء."),
      w("soc-a9", "الوحدة الأولى: الموقع الجغرافي والفلكي",
        "ما الدوائر العرضية الرئيسية التي تمر بقارة أمريكا الشمالية؟ حدّد موقعها بالقارة.",
        "يمر بقارة أمريكا الشمالية مدار السرطان في جنوبها (بالمكسيك) والدائرة القطبية الشمالية في شمالها (بكندا وألاسكا)."),
      w("soc-a10", "الوحدة الأولى: قارات العالم الجديد",
        "رتّب قارات العالم الجديد تنازليًا (من الأكبر إلى الأصغر) من حيث المساحة.",
        "أمريكا الشمالية أولًا، ثم أمريكا الجنوبية، ثم أنتاركتيكا، ثم أستراليا أصغرها."),
      w("soc-a11", "الوحدة الأولى: أهمية الموقع",
        "بم تفسر: الأهمية الاقتصادية لموقع قارات العالم الجديد؟",
        "لأنها تطل على محيطات وبحار مهمة للتجارة العالمية، وتتحكم في ممرات ملاحية مثل قناة بنما، وبها موارد طبيعية وزراعية وصناعية ضخمة تجعلها سوقًا ومصدرًا للمنتجات."),
      w("soc-a12", "الوحدة الأولى: أهمية الموقع",
        "بم تفسر: الأهمية الاستراتيجية لموقع قارات العالم الجديد؟",
        "لإشرافها على المحيطين الأطلسي والهادي والممرات المائية العالمية، مما يمنح دولها قدرة على التحكم في حركة الملاحة والتجارة والدفاع."),
      w("soc-a13", "الوحدة الأولى: أهمية الموقع",
        "دلّل على صحة العبارة التالية: لموقع قارات العالم الجديد أهمية حضارية.",
        "لأنها مركز لالتقاء الثقافات الأوروبية والأفريقية والآسيوية نتيجة الهجرات، فامتزجت فيها الحضارات واللغات والعادات."),
      w("soc-a14", "الوحدة الأولى: أهمية الموقع",
        "ما النتائج التي ترتبت على حفر قناة بنما؟",
        "اختصرت المسافة والوقت بين المحيطين الأطلسي والهادي، وسهّلت حركة التجارة العالمية، وزادت الأهمية الاستراتيجية والاقتصادية لبنما وقارات العالم الجديد."),
    ],
  },
  {
    subjectId: "arabic", name: "اللغة العربية", icon: "arabic", color: "#fb923c",
    officialUrl: `${BASE}/Arabic_prep3_t1_Assmt.pdf`,
    questions: [
      w("ar-a1", "قراءة: أغلى من الذهب",
        "من درس «أغلى من الذهب»: ما الذي يمثّله موقف البطل المصري محمد رشوان في المباراة النهائية في لوس أنجلوس؟",
        "يمثل التمسك بالأخلاق والنزاهة والرحمة فوق الفوز بالميدالية الذهبية؛ فالأخلاق أغلى من الذهب، وموقفه صورة مشرفة للشباب الذي يتمسك بآدابه مهما كانت المغريات."),
      w("ar-a2", "قراءة: أغلى من الذهب",
        "علّل: الأخلاق هي السياج الواقي للشباب في كنف مجتمعاتهم.",
        "لأن الأخلاق تحمي الشباب من الانزلاق نحو الممارسات غير السوية، وتجعلهم يتمسكون بالنزاهة والرحمة في كل موقف، فهي سياج يحفظهم ومجتمعهم."),
      w("ar-a3", "قراءة: أغلى من الذهب",
        "ما الأمر الذي علمه اللاعب محمد رشوان أثناء الإحماء وقبيل انطلاق اللقاء النهائي؟",
        "علم أن منافسه الياباني مصاب في قدمه، فكان بإمكانه استغلال إصابته لتحقيق فوز سهل، لكنه رفض ذلك التزامًا بأخلاقه."),
      w("ar-a4", "قراءة: أغلى من الذهب",
        "دلّل على أثر المبادئ الرياضية السامية على الفوز بالميدالية الذهبية.",
        "الدليل أن محمد رشوان رفض استغلال إصابة منافسه وخسر الميدالية الذهبية، لكنه كسب احترام العالم كله، فثبت أن الأخلاق والمبادئ أبقى من الذهب."),
      mcq("ar-a5", "قراءة: أغلى من الذهب",
        "«نتعلم من الدرس أن النجاح القائم على استغلال الآخرين نجاح حقيقي». ضع علامة (✓) أو (×): العبارة…",
        ["صحيحة", "خاطئة"], 1,
        "العبارة خاطئة؛ فالنجاح الحقيقي يقوم على النزاهة لا على استغلال الآخرين."),
      mcq("ar-a6", "قراءة: أغلى من الذهب",
        "«الهدف الأسمى في الرياضة هو تحقيق الفوز فقط». ضع علامة (✓) أو (×): العبارة…",
        ["صحيحة", "خاطئة"], 1,
        "العبارة خاطئة؛ فالهدف الأسمى هو الأخلاق والروح الرياضية قبل الفوز."),
      mcq("ar-a7", "قراءة: أغلى من الذهب",
        "«تؤكد سيرة محمد رشوان أن الأخلاق تبقى بريقًا أكثر من الذهب مع مرور الزمن». ضع علامة (✓) أو (×): العبارة…",
        ["صحيحة", "خاطئة"], 0,
        "العبارة صحيحة؛ فموقف رشوان ما زال يُروى بعد عقود، بينما تُنسى الميداليات."),
      w("ar-a8", "القواعد النحوية: اسم الفاعل",
        "«إن الطالب المجِدّ في دراسته، الساعي إلى المعالي، يظل شاكرًا لفضل معلميه، مستمسكًا لنصحهم، مجتنبًا رفقاء السوء؛ ليكون صانعًا لمستقبل مشرق يخدم به وطنه». استخرج من الفقرة كل اسم فاعل، وبيّن فعله ونوعه.",
        "المجِدّ: من الفعل غير الثلاثي أجدّ. الساعي: من الثلاثي سعى. شاكرًا: من الثلاثي شكر. مستمسكًا: من غير الثلاثي استمسك. مجتنبًا: من غير الثلاثي اجتنب. صانعًا: من الثلاثي صنع."),
      mcq("ar-a9", "القواعد النحوية: اسم الفاعل",
        "اختر الصواب مما بين القوسين: المؤمن …… بالخير دائمًا. (الفعل: دعا)",
        ["داعِي", "داعٍ", "داعيًا", "مدعو"], 1,
        "اسم الفاعل من دعا: داعٍ، وتحذف ياؤه لأنه اسم منقوص نكرة غير مضاف."),
      mcq("ar-a10", "القواعد النحوية: اسم الفاعل",
        "اختر الصواب مما بين القوسين: أنت …… يد العون للمحتاجين. (الفعل: مدّ)",
        ["مادٌّ", "مادٍ", "ممدٌّ", "مايد"], 0,
        "اسم الفاعل من مدّ: مادّ، على وزن فاعل مع إدغام الدالين."),
      mcq("ar-a11", "القواعد النحوية: اسم الفاعل",
        "اختر الصواب مما بين القوسين: المعلم …… شرح الدرس. (الفعل: أعاد)",
        ["عائد", "معاود", "معيد", "معاد"], 2,
        "اسم الفاعل من أعاد (غير ثلاثي): مُعيد، على وزن مضارعه مع إبدال حرف المضارعة ميمًا مضمومة وكسر ما قبل الآخر."),
      mcq("ar-a12", "القواعد النحوية: اسم الفاعل",
        "اختر الصواب مما بين القوسين: الحق …… لأصحابه. (الفعل: رجع)",
        ["راجع", "مراجع", "مسترجع", "مرجع"], 0,
        "اسم الفاعل من رجع الثلاثي: راجع على وزن فاعل."),
    ],
  },
  {
    subjectId: "english", name: "اللغة الإنجليزية", icon: "english", color: "#60a5fa",
    officialUrl: `${BASE}/English_prep3_t1_Assmt.pdf`,
    questions: [
      w("en-a1", "Unit 1: Story Time",
        "Why did Zeina feel sad when she saw the playground?",
        "Because it was dull and empty, with no plants or flowers, and she felt it could be a much better place."),
      w("en-a2", "Unit 1: Story Time",
        "What idea did Zeina have?",
        "She had the idea of planting a school garden in the empty area to make the school more beautiful."),
      w("en-a3", "Unit 1: Story Time",
        "Why wasn't Zeina sure that anyone would listen to her?",
        "Because she was shy and not confident, and she thought the other students might laugh at her idea."),
      w("en-a4", "Unit 1: Story Time",
        "What did Nancy think of the garden idea?",
        "Nancy liked the idea and encouraged Zeina; she thought it was a great idea and helped her with the project."),
      mcq("en-a5", "Unit 1: Story Time — Homework",
        "Read and put (T) True or (F) False: Zeina felt that the school playground was full of life.",
        ["True", "False"], 1,
        "False. Zeina felt the playground was dull and empty."),
      mcq("en-a6", "Unit 1: Story Time — Homework",
        "Read and put (T) True or (F) False: Zeina wanted to plant a garden although she didn't know much about planting.",
        ["True", "False"], 0,
        "True. She wanted to plant a garden although she didn't know much about planting."),
      mcq("en-a7", "Unit 1: Story Time — Homework",
        "Read and put (T) True or (F) False: Nancy was a dishonest person.",
        ["True", "False"], 1,
        "False. Nancy was honest and helpful."),
      mcq("en-a8", "Unit 1: Story Time — Homework",
        "Read and put (T) True or (F) False: Zeina believed that the garden could bring the school community together.",
        ["True", "False"], 0,
        "True. She believed the garden could bring the school community together."),
      w("en-a9", "Unit 1: Let's Talk / This Is Me",
        "Use the correct form of the present perfect: My sister ……………… (break) her phone again!",
        "has broken (present perfect: has + past participle)."),
      w("en-a10", "Unit 1: Let's Talk / This Is Me",
        "Use the correct form of the present perfect: I ……………… (not see) that movie yet.",
        "haven't seen (present perfect negative with yet)."),
      w("en-a11", "Unit 1: Let's Talk / This Is Me",
        "Use the correct form of the present perfect: She ……………… (study) English since she was a child.",
        "has studied (present perfect with since)."),
      mcq("en-a12", "Unit 1: Reading",
        "Read: “True beauty lies within, beyond the surface. While appearances may catch the eye, it is character, kindness, and passion that leave a lasting impression.”\nAccording to the passage, true beauty consists of ………………",
        ["perfect features", "character and kindness", "expensive clothes", "social media likes"], 1,
        "The passage says true beauty is character, kindness and passion."),
      mcq("en-a13", "Unit 1: Reading",
        "“Confidence comes from embracing my flaws and strengths alike.”\nAs mentioned in the passage, confidence comes from ………………",
        ["others' opinions", "embracing flaws and strengths", "makeup and filters", "following trends"], 1,
        "Confidence comes from embracing your flaws and strengths."),
    ],
  },
];

/* مواد كتابها الرسمي لسه ما اتكتبش نصيًا في المنصة — بنقول كده بصراحة
   بدل ما نخترع أسئلة وننسبها للكتاب. */
export const ASSESSMENT_PENDING: { subjectId: string; name: string; icon: string; color: string }[] = [
  { subjectId: "math", name: "الرياضيات", icon: "math", color: "#f472b6" },
  { subjectId: "science", name: "العلوم", icon: "science", color: "#2dd4bf" },
  { subjectId: "religion", name: "التربية الدينية الإسلامية", icon: "religion", color: "#a78bfa" },
  { subjectId: "tech", name: "التكنولوجيا", icon: "tech", color: "#38bdf8" },
  { subjectId: "art", name: "التربية الفنية", icon: "art", color: "#fb7185" },
];
