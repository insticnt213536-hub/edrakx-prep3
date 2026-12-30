/* سجل الكورسات والدروس الحقيقية على السيرفر — مولّد من client/src/catalog.ts
   عشان السيرفر يتأكد إن الدرس موجود فعلًا وإن إجابة سؤاله صح قبل منح XP أو شهادة.
   لو الكتالوج اتغير، حدّث الملف ده من نفس المصدر. */
export const ACADEMY_REGISTRY: Record<string, { title: string; lessons: Record<string, number> }> = {
 "study-skills": {
  "title": "مهارات المذاكرة والتركيز",
  "lessons": {
   "s1": 1,
   "s2": 1,
   "s3": 2,
   "s4": 2,
   "s5": 1
  }
 },
 "logic": {
  "title": "التفكير المنطقي",
  "lessons": {
   "l1": 1,
   "l2": 2,
   "l3": 1,
   "l4": 1,
   "l5": 1
  }
 },
 "problem-solving": {
  "title": "حل المشكلات والتفكير الحاسوبي",
  "lessons": {
   "p1": 1,
   "p2": 1,
   "p3": 1,
   "p4": 1,
   "p5": 1
  }
 },
 "english-skills": {
  "title": "اللغة الإنجليزية للحياة والدراسة",
  "lessons": {
   "e1": 1,
   "e2": 1,
   "e3": 1,
   "e4": 1,
   "e5": 1
  }
 },
 "digital": {
  "title": "المهارات الرقمية والأمان على الإنترنت",
  "lessons": {
   "d1": 2,
   "d2": 1,
   "d3": 1,
   "d4": 1,
   "d5": 1
  }
 },
 "ai-basics": {
  "title": "أساسيات الذكاء الاصطناعي",
  "lessons": {
   "a1": 1,
   "a2": 1,
   "a3": 1,
   "a4": 1,
   "a5": 1
  }
 },
 "programming-intro": {
  "title": "مدخل إلى البرمجة من الصفر",
  "lessons": {
   "c1": 1,
   "c2": 1,
   "c3": 0,
   "c4": 0,
   "c5": 0
  }
 },
 "creative-design": {
  "title": "أساسيات التصميم والإبداع",
  "lessons": {
   "d1": 1,
   "d2": 1,
   "d3": 1,
   "d4": 1
  }
 },
 "business-start": {
  "title": "ريادة الأعمال من الصفر",
  "lessons": {
   "b1": 1,
   "b2": 1,
   "b3": 1,
   "b4": 1
  }
 },
 "languages-english": {
  "title": "إنجليزية للتواصل اليومي",
  "lessons": {
   "e1": 1,
   "e2": 1,
   "e3": 1,
   "e4": 1
  }
 },
 "universe-astro": {
  "title": "الكون والفلك والتاريخ",
  "lessons": {
   "u1": 1,
   "u2": 0,
   "u3": 1,
   "u4": 1
  }
 },
 "lab-electronics": {
  "title": "الإلكترونيات والروبوتات",
  "lessons": {
   "r1": 0,
   "r2": 1,
   "r3": 1,
   "r4": 1
  }
 },
 "ai-projects": {
  "title": "مشروعات الذكاء الاصطناعي",
  "lessons": {
   "p1": 1,
   "p2": 1,
   "p3": 1,
   "p4": 1
  }
 },
 "code-python": {
  "title": "مسار Python",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-javascript": {
  "title": "مسار JavaScript",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-typescript": {
  "title": "مسار TypeScript",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-html": {
  "title": "مسار HTML",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-css": {
  "title": "مسار CSS",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-java": {
  "title": "مسار Java",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-c": {
  "title": "مسار C",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-cpp": {
  "title": "مسار C++",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-csharp": {
  "title": "مسار C#",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-php": {
  "title": "مسار PHP",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-sql": {
  "title": "مسار SQL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-dart": {
  "title": "مسار Dart",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-kotlin": {
  "title": "مسار Kotlin",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-swift": {
  "title": "مسار Swift",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-go": {
  "title": "مسار Go",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-rust": {
  "title": "مسار Rust",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-ruby": {
  "title": "مسار Ruby",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-r": {
  "title": "مسار R",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-matlab": {
  "title": "مسار MATLAB",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-scratch": {
  "title": "مسار Scratch",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-bash": {
  "title": "مسار Bash / Shell",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-powershell": {
  "title": "مسار PowerShell",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-batch": {
  "title": "مسار Batch",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-perl": {
  "title": "مسار Perl",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-lua": {
  "title": "مسار Lua",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-julia": {
  "title": "مسار Julia",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-elixir": {
  "title": "مسار Elixir",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-erlang": {
  "title": "مسار Erlang",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-groovy": {
  "title": "مسار Groovy",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-d": {
  "title": "مسار D",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-objectivec": {
  "title": "مسار Objective-C",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-cobol": {
  "title": "مسار COBOL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-fsharp": {
  "title": "مسار F#",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-vbnet": {
  "title": "مسار Visual Basic .NET",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-haskell": {
  "title": "مسار Haskell",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-scala": {
  "title": "مسار Scala",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-coffeescript": {
  "title": "مسار CoffeeScript",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-ada": {
  "title": "مسار Ada",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-assembly": {
  "title": "مسار Assembly x86",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-pascal": {
  "title": "مسار Pascal",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-delphi": {
  "title": "مسار Delphi / Object Pascal",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-fortran": {
  "title": "مسار Fortran",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-lisp": {
  "title": "مسار Common Lisp",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-scheme": {
  "title": "مسار Scheme",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-clojure": {
  "title": "مسار Clojure",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-prolog": {
  "title": "مسار Prolog",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-smalltalk": {
  "title": "مسار Smalltalk",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-nim": {
  "title": "مسار Nim",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-crystal": {
  "title": "مسار Crystal",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-zig": {
  "title": "مسار Zig",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-vlang": {
  "title": "مسار V",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-odin": {
  "title": "مسار Odin",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-gleam": {
  "title": "مسار Gleam",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-ocaml": {
  "title": "مسار OCaml",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-elm": {
  "title": "مسار Elm",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-purescript": {
  "title": "مسار PureScript",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-idris": {
  "title": "مسار Idris",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-lean": {
  "title": "مسار Lean",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-apl": {
  "title": "مسار APL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-tcl": {
  "title": "مسار Tcl",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-raku": {
  "title": "مسار Raku",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-awk": {
  "title": "مسار AWK",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-forth": {
  "title": "مسار Forth",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-solidity": {
  "title": "مسار Solidity",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-move": {
  "title": "مسار Move",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-vyper": {
  "title": "مسار Vyper",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-cairo": {
  "title": "مسار Cairo",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-verilog": {
  "title": "مسار Verilog",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-vhdl": {
  "title": "مسار VHDL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-glsl": {
  "title": "مسار GLSL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-hlsl": {
  "title": "مسار HLSL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-cuda": {
  "title": "مسار CUDA C++",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-wat": {
  "title": "مسار WebAssembly (WAT)",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-gdscript": {
  "title": "مسار GDScript",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-arduino": {
  "title": "مسار Arduino C++",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-abap": {
  "title": "مسار ABAP",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-apex": {
  "title": "مسار Apex",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-sas": {
  "title": "مسار SAS",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-wolfram": {
  "title": "مسار Wolfram Language",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-graphql": {
  "title": "مسار GraphQL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-plsql": {
  "title": "مسار PL/SQL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-tsql": {
  "title": "مسار T-SQL",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-mongodb": {
  "title": "مسار MongoDB Query",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-mojo": {
  "title": "مسار Mojo",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-carbon": {
  "title": "مسار Carbon",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-haxe": {
  "title": "مسار Haxe",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-react": {
  "title": "مسار React (JSX)",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-qsharp": {
  "title": "مسار Q#",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 },
 "code-brainfuck": {
  "title": "مسار Brainfuck",
  "lessons": {
   "t1": 1,
   "t2": 0,
   "t3": 1,
   "t4": 1,
   "t5": 1,
   "t6": 1
  }
 }
};
