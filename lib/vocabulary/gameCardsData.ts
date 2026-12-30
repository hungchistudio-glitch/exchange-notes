import "server-only";

/* =========================================================
   The word games' cards, as a dictionary: the data

   Written by scripts/game-cards-data.mjs from the word bank of Hangyumi and
   its two twins; never by hand. 240 words in each of the seven languages
   (B1 to C2, reviewed with the bank), with what each is called in the other
   six. gameCards.ts looks words up in it.

     language the word is in|part of speech|en|zh-TW|es|fr|it|ja|ko

   Several forms are separated by ";", and the first is the one a card shows.
   ========================================================= */

export const GAME_CARDS_SOURCE = `
en|noun|journey|旅程|viaje|voyage|viaggio|旅|여정
en|verb|borrow|借|pedir prestado|emprunter|prendere in prestito|借りる|빌리다
en|verb|celebrate|慶祝|celebrar|fêter|festeggiare|祝う|축하하다
en|adjective|confident|有自信的|seguro de sí mismo|sûr de soi|sicuro di sé|自信がある|자신 있는
en|adjective|delicious|美味的|delicioso|délicieux|delizioso|おいしい|맛있는
en|noun|emergency|緊急情況|emergencia|urgence|emergenza|緊急事態|비상사태
en|noun|equipment|設備|equipo|équipement|attrezzatura|装備|장비
en|adjective|generous|慷慨的|generoso|généreux|generoso|気前がいい|너그러운
en|adjective|honest|誠實的|honesto|honnête|onesto|正直な|정직한
en|noun|knowledge|知識|conocimiento|connaissance|conoscenza|知識|지식
en|noun|luggage|行李|equipaje|bagages|bagaglio|荷物|짐
en|noun|mystery|謎|misterio|mystère|mistero|謎|수수께끼
en|noun|opinion|意見|opinión|avis|opinione|意見|의견
en|adjective|patient|有耐心的|paciente|patient|paziente|我慢強い|참을성 있는
en|noun|receipt|收據|recibo|reçu|ricevuta|領収書|영수증
en|noun|schedule|時間表|horario|emploi du temps|orario|予定表|일정표
en|noun|ceiling|天花板|techo|plafond|soffitto|天井|천장
en|noun|tradition|傳統|tradición|tradition|tradizione|伝統|전통
en|noun|village|村莊|pueblo|village|villaggio|村|마을
en|noun|weather|天氣|tiempo|météo|tempo|天気|날씨
en|verb|whisper|低聲說|susurrar|chuchoter|sussurrare|ささやく|속삭이다
en|adjective|wonderful|美好的|maravilloso|merveilleux|meraviglioso|すばらしい|멋진
en|verb|achieve|達成|lograr|réaliser|raggiungere|達成する|이루다
en|noun|advice|建議|consejo|conseil|consiglio|助言|조언
en|adjective|ancient|古老的|antiguo|ancien|antico|古代の|고대의
en|noun|bridge|橋|puente|pont|ponte|橋|다리
en|adjective|crowded|擁擠的|abarrotado|bondé|affollato|混んでいる|붐비는
en|verb|explore|探索|explorar|explorer|esplorare|探検する|탐험하다
en|noun|festival|節慶|festival|festival|festival|祭り|축제
en|noun|island|島|isla|île|isola|島|섬
en|noun|adventure|冒險|aventura|aventure|avventura|冒険|모험
en|adjective|comfortable|舒適的|cómodo|confortable|comodo|快適な|편안한
en|adjective|dangerous|危險的|peligroso|dangereux|pericoloso|危険な|위험한
en|verb|discover|發現|descubrir|découvrir|scoprire|発見する|발견하다
en|noun|entrance|入口|entrada|entrée|ingresso|入り口|입구
en|adjective|exhausted|精疲力竭的|agotado|épuisé|esausto|へとへと|기진맥진한
en|adjective|familiar|熟悉的|familiar|familier|familiare|なじみのある|익숙한
en|adjective|frightened|害怕的|asustado|effrayé|spaventato|おびえた|겁먹은
en|noun|furniture|家具|muebles|meubles|mobili|家具|가구
en|noun|hobby|嗜好|afición|passe-temps|hobby|趣味|취미
en|verb|improve|改善|mejorar|améliorer|migliorare|改善する|개선하다
en|noun|invention|發明|invento|invention|invenzione|発明|발명
en|adjective|lonely|寂寞的|solo|seul|solo|孤独な|외로운
en|noun|medicine|藥|medicina|médicament|medicina|薬|약
en|noun|nephew|姪子|sobrino|neveu|nipote|甥|조카
en|adjective|ordinary|普通的|corriente|ordinaire|ordinario|普通の|평범한
en|noun|passenger|乘客|pasajero|passager|passeggero|乗客|승객
en|adjective|polite|有禮貌的|educado|poli|educato|礼儀正しい|공손한
en|verb|prefer|比較喜歡|preferir|préférer|preferire|好む|선호하다
en|noun|recipe|食譜|receta|recette|ricetta|レシピ|요리법
en|verb|relax|放鬆|relajarse|se détendre|rilassarsi|くつろぐ|쉬다
en|verb|rescue|救援|rescatar|secourir|soccorrere|救助する|구조하다
en|noun|shelter|避難所|refugio|abri|riparo|避難所|대피소
en|noun|silence|寂靜|silencio|silence|silenzio|静けさ|침묵
en|noun|stranger|陌生人|desconocido|inconnu|sconosciuto|見知らぬ人|낯선 사람
en|noun|surprise|驚喜|sorpresa|surprise|sorpresa|驚き|놀라움
en|noun|temperature|溫度|temperatura|température|temperatura|温度|온도
en|noun|uniform|制服|uniforme|uniforme|uniforme|制服|제복
en|noun|volunteer|志工|voluntario|bénévole|volontario|ボランティア|자원봉사자
en|adjective|wealthy|富有的|adinerado|riche|ricco|裕福な|부유한
en|noun|resilience|韌性|resiliencia|résilience|resilienza|回復力|회복력
en|adjective|ambiguous|模稜兩可的|ambiguo|ambigu|ambiguo|曖昧な|모호한
en|adjective|reluctant|不情願的|reacio|réticent|riluttante|気が進まない|마지못한
en|adjective|thorough|徹底的|minucioso|minutieux|accurato|徹底的な|철저한
en|noun|compromise|妥協|compromiso|compromis|compromesso|妥協|타협
en|noun|consequence|後果|consecuencia|conséquence|conseguenza|結果|결과
en|verb|negotiate|談判|negociar|négocier|negoziare|交渉する|협상하다
en|noun|obstacle|障礙|obstáculo|obstacle|ostacolo|障害|장애물
en|verb|persuade|說服|convencer|persuader|convincere|説得する|설득하다
en|adjective|sustainable|永續的|sostenible|durable|sostenibile|持続可能な|지속 가능한
en|adjective|inevitable|不可避免的|inevitable|inévitable|inevitabile|避けられない|불가피한
en|adjective|genuine|真正的|auténtico|authentique|autentico|本物の|진짜의
en|noun|enthusiasm|熱忱|entusiasmo|enthousiasme|entusiasmo|熱意|열정
en|verb|hesitate|猶豫|dudar|hésiter|esitare|ためらう|망설이다
en|adjective|vulnerable|脆弱的|vulnerable|vulnérable|vulnerabile|傷つきやすい|취약한
en|noun|curiosity|好奇心|curiosidad|curiosité|curiosità|好奇心|호기심
en|noun|dilemma|兩難|dilema|dilemme|dilemma|板挟み|딜레마
en|adjective|elaborate|精心的|elaborado|élaboré|elaborato|手の込んだ|정교한
en|verb|flourish|蓬勃發展|florecer|s'épanouir|prosperare|栄える|번창하다
en|noun|gratitude|感激|gratitud|gratitude|gratitudine|感謝|감사
en|verb|implement|實施|implementar|mettre en œuvre|attuare|実行する|실행하다
en|noun|nostalgia|懷舊|nostalgia|nostalgie|nostalgia|郷愁|향수
en|verb|overwhelm|使不堪負荷|abrumar|submerger|sopraffare|圧倒する|압도하다
en|noun|priority|優先事項|prioridad|priorité|priorità|優先事項|우선순위
en|adjective|reliable|可靠的|fiable|fiable|affidabile|信頼できる|믿을 만한
en|adjective|scarce|稀少的|escaso|rare|scarso|乏しい|부족한
en|verb|tolerate|容忍|tolerar|tolérer|tollerare|耐える|참다
en|adjective|versatile|多才多藝的|versátil|polyvalent|versatile|多才な|다재다능한
en|verb|wander|漫步|deambular|errer|vagare|さまよう|거닐다
en|noun|evidence|證據|prueba|preuve|prova|証拠|증거
en|verb|accomplish|完成|lograr|accomplir|compiere|成し遂げる|성취하다
en|adjective|adequate|足夠的|adecuado|adéquat|adeguato|十分な|적절한
en|verb|anticipate|預期|prever|anticiper|prevedere|予期する|예상하다
en|noun|assumption|假設|suposición|supposition|supposizione|思い込み|가정
en|adjective|beneficial|有益的|beneficioso|bénéfique|benefico|有益な|유익한
en|adjective|cautious|謹慎的|cauteloso|prudent|cauto|用心深い|조심스러운
en|noun|coincidence|巧合|coincidencia|coïncidence|coincidenza|偶然|우연
en|adjective|conscious|有意識的|consciente|conscient|cosciente|意識のある|의식하는
en|adjective|controversial|有爭議的|polémico|controversé|controverso|物議をかもす|논란이 많은
en|adjective|deliberate|故意的|deliberado|délibéré|deliberato|意図的な|고의적인
en|adjective|diverse|多元的|diverso|divers|diverso|多様な|다양한
en|verb|exaggerate|誇大|exagerar|exagérer|esagerare|誇張する|과장하다
en|adjective|fragile|易碎的|frágil|fragile|fragile|壊れやすい|깨지기 쉬운
en|other|gradually|逐漸地|gradualmente|progressivement|gradualmente|徐々に|점차
en|adjective|humble|謙虛的|humilde|humble|umile|謙虚な|겸손한
en|noun|ignorance|無知|ignorancia|ignorance|ignoranza|無知|무지
en|verb|justify|證明…有理|justificar|justifier|giustificare|正当化する|정당화하다
en|noun|legacy|遺產|legado|héritage|eredità|遺産|유산
en|adjective|mature|成熟的|maduro|mûr|maturo|成熟した|성숙한
en|verb|neglect|忽視|descuidar|négliger|trascurare|ないがしろにする|방치하다
en|other|occasionally|偶爾|de vez en cuando|de temps en temps|ogni tanto|たまに|이따금
en|noun|perspective|觀點|perspectiva|perspective|prospettiva|観点|관점
en|adjective|precise|精確的|preciso|précis|preciso|精密な|정확한
en|noun|rebellion|叛亂|rebelión|rébellion|ribellione|反乱|반란
en|noun|sacrifice|犧牲|sacrificio|sacrifice|sacrificio|犠牲|희생
en|adjective|shallow|淺的|poco profundo|peu profond|poco profondo|浅い|얕은
en|adjective|sincere|真誠的|sincero|sincère|sincero|誠実な|진실한
en|adjective|temporary|暫時的|temporal|temporaire|temporaneo|一時的な|일시적인
en|adjective|urgent|緊急的|urgente|urgent|urgente|緊急の|긴급한
en|adjective|widespread|普遍的|generalizado|répandu|diffuso|広範囲の|널리 퍼진
en|adjective|ubiquitous|無所不在的|omnipresente|omniprésent|onnipresente|遍在する|어디에나 있는
en|adjective|meticulous|一絲不苟的|meticuloso|méticuleux|meticoloso|几帳面な|꼼꼼한
en|adjective|pragmatic|務實的|pragmático|pragmatique|pragmatico|実利的な|실용적인
en|adjective|eloquent|雄辯的|elocuente|éloquent|eloquente|雄弁な|유창한
en|noun|scrutiny|審查|escrutinio|examen minutieux|esame accurato|精査|면밀한 조사
en|adjective|plausible|合理的|plausible|plausible|plausibile|もっともらしい|그럴듯한
en|adjective|tenacious|堅韌的|tenaz|tenace|tenace|粘り強い|끈질긴
en|adjective|ambivalent|矛盾的|ambivalente|ambivalent|ambivalente|相反する感情の|양가적인
en|adjective|conspicuous|顯眼的|llamativo|voyant|vistoso|目立つ|눈에 띄는
en|noun|discrepancy|差異|discrepancia|divergence|discrepanza|食い違い|불일치
en|noun|empathy|同理心|empatía|empathie|empatia|共感|공감
en|verb|exacerbate|使惡化|agravar|aggraver|esacerbare|悪化させる|악화시키다
en|adjective|feasible|可行的|factible|faisable|fattibile|実現可能な|실현 가능한
en|verb|hinder|妨礙|obstaculizar|entraver|ostacolare|妨げる|방해하다
en|adjective|inherent|固有的|inherente|inhérent|intrinseco|本来備わった|내재된
en|noun|jeopardy|危險|peligro|péril|pericolo|危険|위험
en|noun|leverage|影響力|influencia|levier|leva|影響力|영향력
en|adjective|mundane|平凡的|mundano|banal|banale|平凡な|평범한
en|adjective|notorious|惡名昭彰的|notorio|tristement célèbre|famigerato|悪名高い|악명 높은
en|adjective|obsolete|過時的|obsoleto|obsolète|obsoleto|時代遅れの|구식의
en|noun|paradox|悖論|paradoja|paradoxe|paradosso|逆説|역설
en|adjective|profound|深刻的|profundo|profond|profondo|深遠な|심오한
en|verb|reconcile|調和|reconciliar|réconcilier|riconciliare|和解させる|화해시키다
en|adjective|spontaneous|自發的|espontáneo|spontané|spontaneo|自発的な|자발적인
en|adjective|subtle|微妙的|sutil|subtil|sottile|微妙な|미묘한
en|verb|undermine|削弱|socavar|saper|minare|損なう|약화시키다
en|adjective|volatile|多變的|volátil|instable|volatile|不安定な|변덕스러운
en|adjective|intricate|錯綜複雜的|intrincado|complexe|intricato|入り組んだ|복잡한
en|adjective|benevolent|仁慈的|benévolo|bienveillant|benevolo|慈悲深い|자비로운
en|adjective|candid|坦率的|franco|franc|schietto|率直な|솔직한
en|verb|alleviate|減輕|aliviar|soulager|alleviare|和らげる|완화하다
en|adjective|arbitrary|任意的|arbitrario|arbitraire|arbitrario|恣意的な|임의적인
en|noun|catalyst|催化劑|catalizador|catalyseur|catalizzatore|触媒|촉매
en|adjective|complacent|自滿的|complaciente|suffisant|compiaciuto|慢心した|안주하는
en|adjective|contingent|視情況而定的|supeditado|subordonné|subordinato|次第の|~에 달린
en|adjective|convoluted|繁複難解的|enrevesado|alambiqué|contorto|込み入った|난해한
en|verb|deteriorate|惡化|deteriorarse|se détériorer|deteriorarsi|悪化する|악화되다
en|noun|dichotomy|二分法|dicotomía|dichotomie|dicotomia|二分法|이분법
en|adjective|diligent|勤奮的|diligente|assidu|diligente|勤勉な|부지런한
en|adjective|elusive|難以捉摸的|esquivo|insaisissable|sfuggente|とらえどころのない|잡히지 않는
en|verb|emulate|效法|emular|imiter|emulare|見習う|본받다
en|adjective|entrenched|根深蒂固的|arraigado|enraciné|radicato|根深い|뿌리 깊은
en|adjective|explicit|明確的|explícito|explicite|esplicito|明示的な|명시적인
en|verb|fluctuate|波動|fluctuar|fluctuer|fluttuare|変動する|변동하다
en|adjective|impartial|公正的|imparcial|impartial|imparziale|公平な|공정한
en|noun|incentive|誘因|incentivo|incitation|incentivo|動機づけ|동기
en|adjective|indigenous|原住的|indígena|indigène|indigeno|先住の|토착의
en|adjective|lucrative|賺錢的|lucrativo|lucratif|redditizio|もうかる|수익성 좋은
en|verb|mitigate|緩和|mitigar|atténuer|mitigare|緩和する|완화하다
en|noun|nuance|細微差別|matiz|nuance|sfumatura|ニュアンス|뉘앙스
en|adjective|ominous|不祥的|siniestro|inquiétant|minaccioso|不吉な|불길한
en|adjective|prolific|多產的|prolífico|prolifique|prolifico|多作な|다작하는
en|adjective|provisional|暫定的|provisional|provisoire|provvisorio|暫定的な|잠정적인
en|noun|rhetoric|修辭|retórica|rhétorique|retorica|美辞麗句|수사
en|adjective|robust|穩健的|robusto|robuste|robusto|頑丈な|견고한
en|adjective|stagnant|停滯的|estancado|stagnant|stagnante|停滞した|정체된
en|adjective|superficial|膚淺的|superficial|superficiel|superficiale|表面的な|피상적인
en|adjective|tangible|有形的|tangible|tangible|tangibile|具体的な|구체적인
en|adjective|unprecedented|前所未有的|sin precedentes|sans précédent|senza precedenti|前例のない|전례 없는
en|verb|vindicate|證明…正確|reivindicar|justifier|riabilitare|潔白を証明する|정당성을 입증하다
en|adjective|ineffable|難以言喻的|inefable|ineffable|ineffabile|言葉にできない|형언할 수 없는
en|adjective|ephemeral|短暫的|efímero|éphémère|effimero|はかない|덧없는
en|noun|serendipity|意外的幸運|serendipia|sérendipité|serendipità|思わぬ幸運|뜻밖의 행운
en|adjective|quintessential|典型的|por excelencia|par excellence|per eccellenza|典型的な|전형적인
en|verb|obfuscate|使模糊|ofuscar|obscurcir|offuscare|はぐらかす|얼버무리다
en|adjective|perfunctory|敷衍的|superficial|expéditif|sbrigativo|おざなりな|형식적인
en|noun|sycophant|馬屁精|adulador|flagorneur|adulatore|おべっか使い|아첨꾼
en|noun|equanimity|沉著|ecuanimidad|équanimité|equanimità|平静|평정
en|other|ostensibly|表面上|aparentemente|soi-disant|apparentemente|表向きは|표면상으로
en|adjective|recalcitrant|桀驁不馴的|recalcitrante|récalcitrant|recalcitrante|反抗的な|반항적인
en|adjective|laconic|寡言的|lacónico|laconique|laconico|口数の少ない|말수가 적은
en|noun|cacophony|刺耳的噪音|cacofonía|cacophonie|cacofonia|不協和音|불협화음
en|adjective|esoteric|深奧的|esotérico|ésotérique|esoterico|難解な|난해한
en|adjective|magnanimous|寬宏大量的|magnánimo|magnanime|magnanimo|度量の大きい|도량이 큰
en|adjective|pernicious|有害的|pernicioso|pernicieux|pernicioso|有害な|해로운
en|noun|idiosyncrasy|怪癖|idiosincrasia|particularité|idiosincrasia|癖|특이한 버릇
en|verb|juxtapose|並列|yuxtaponer|juxtaposer|giustapporre|並置する|나란히 놓다
en|noun|vicissitude|興衰變遷|vicisitud|vicissitude|vicissitudine|有為転変|우여곡절
en|adjective|lugubrious|憂鬱的|lúgubre|lugubre|lugubre|陰気な|음울한
en|adjective|sanguine|樂觀的|optimista|optimiste|ottimista|楽観的な|낙관적인
en|adjective|inexorable|無法阻擋的|inexorable|inexorable|inesorabile|容赦ない|거스를 수 없는
en|noun|penchant|偏好|inclinación|penchant|inclinazione|好み|취향
en|adjective|querulous|愛抱怨的|quejumbroso|grincheux|lamentoso|愚痴っぽい|투덜거리는
en|noun|zeitgeist|時代精神|espíritu de la época|air du temps|spirito del tempo|時代精神|시대정신
en|noun|anachronism|時代錯置|anacronismo|anachronisme|anacronismo|時代錯誤|시대착오
en|noun|verisimilitude|逼真|verosimilitud|vraisemblance|verosimiglianza|真実味|그럴듯함
en|adjective|mellifluous|悅耳的|melifluo|mélodieux|melodioso|耳に心地よい|감미로운
en|adjective|obstreperous|喧鬧難管的|revoltoso|turbulent|turbolento|騒々しい|소란스러운
en|noun|palimpsest|重寫本|palimpsesto|palimpseste|palinsesto|重ね書き|덧쓴 흔적
en|adjective|effervescent|活潑的|efervescente|pétillant|frizzante|はつらつとした|생기 넘치는
en|adjective|abstruse|深奧難懂的|abstruso|abstrus|astruso|難解な|심오한
en|verb|acquiesce|默許|consentir|acquiescer|acconsentire|黙って従う|묵인하다
en|verb|ameliorate|改善|mejorar|améliorer|migliorare|改善する|개선하다
en|noun|anathema|深惡痛絕之物|anatema|anathème|anatema|忌み嫌うもの|혐오의 대상
en|adjective|apocryphal|杜撰的|apócrifo|apocryphe|apocrifo|真偽の疑わしい|출처가 의심스러운
en|noun|cognoscenti|行家|entendidos|connaisseurs|intenditori|通人|전문가들
en|adjective|concomitant|伴隨的|concomitante|concomitant|concomitante|付随する|수반하는
en|adjective|desultory|散漫的|inconexo|décousu|svogliato|散漫な|산만한
en|adjective|diaphanous|薄透的|diáfano|diaphane|diafano|透き通るような|비칠 듯한
en|adjective|ebullient|興高采烈的|exultante|exubérant|esuberante|元気あふれる|열정이 넘치는
en|adjective|egregious|惡劣至極的|atroz|flagrant|clamoroso|甚だしい|지독한
en|verb|enervate|使衰弱|debilitar|affaiblir|snervare|消耗させる|기력을 빼앗다
en|adjective|evanescent|轉瞬即逝的|evanescente|évanescent|evanescente|消えゆく|덧없이 사라지는
en|adjective|fastidious|講究的|quisquilloso|pointilleux|pignolo|潔癖な|까다로운
en|adjective|grandiloquent|浮誇的|grandilocuente|grandiloquent|magniloquente|大げさな|과장된
en|noun|hegemony|霸權|hegemonía|hégémonie|egemonia|覇権|패권
en|noun|iconoclast|反傳統者|iconoclasta|iconoclaste|iconoclasta|因習打破の人|우상 파괴자
en|adjective|impecunious|身無分文的|pobre|impécunieux|squattrinato|貧しい|가난한
en|adjective|insouciant|漫不經心的|despreocupado|insouciant|spensierato|のんきな|태평한
en|adjective|loquacious|多話的|locuaz|loquace|loquace|おしゃべりな|수다스러운
en|adjective|mendacious|不誠實的|mendaz|mensonger|menzognero|うそつきの|거짓된
en|adjective|nefarious|邪惡的|nefasto|infâme|nefando|極悪な|흉악한
en|adjective|obsequious|諂媚的|servil|obséquieux|ossequioso|へつらう|아부하는
en|adjective|parsimonious|吝嗇的|tacaño|parcimonieux|parsimonioso|けちな|인색한
en|adjective|perspicacious|敏銳的|perspicaz|perspicace|perspicace|洞察力のある|통찰력 있는
en|adjective|pusillanimous|懦弱的|pusilánime|pusillanime|pusillanime|臆病な|겁 많은
en|adjective|sagacious|睿智的|sagaz|sagace|sagace|賢明な|현명한
en|noun|solipsism|唯我論|solipsismo|solipsisme|solipsismo|独我論|유아론
en|adjective|truculent|好鬥的|agresivo|agressif|aggressivo|けんか腰の|호전적인
en|adjective|vituperative|謾罵的|injurioso|injurieux|ingiurioso|罵倒する|독설에 찬
zh-TW|noun|travel|旅行|viaje|voyage|viaggio|旅行|여행
zh-TW|noun|library|圖書館|biblioteca|bibliothèque|biblioteca|図書館|도서관
zh-TW|noun|experience|經驗|experiencia|expérience|esperienza|経験|경험
zh-TW|noun|habit|習慣|costumbre|habitude|abitudine|習慣|습관
zh-TW|noun|opportunity|機會|oportunidad|occasion|occasione|機会|기회
zh-TW|noun|environment|環境|entorno|environnement|ambiente|環境|환경
zh-TW|noun|interest|興趣|interés|intérêt|interesse|興味|흥미
zh-TW|verb|decide|決定|decidir|décider|decidere|決める|결정하다
zh-TW|verb|prepare|準備|preparar|préparer|preparare|用意する|준비하다
zh-TW|verb|discuss|討論|discutir|discuter|discutere|話し合う|토론하다
zh-TW|adjective|lively|熱鬧|animado|animé|animato|にぎやかな|북적이는
zh-TW|adjective|quiet|安靜|tranquilo|calme|tranquillo|静かな|조용한
zh-TW|adjective|nervous|緊張|nervioso|nerveux|nervoso|緊張した|긴장한
zh-TW|adjective|relaxed|輕鬆|relajado|détendu|rilassato|気楽な|홀가분한
zh-TW|noun|neighbour|鄰居|vecino|voisin|vicino|隣人|이웃
zh-TW|noun|weather|天氣|tiempo|météo|tempo|天気|날씨
zh-TW|noun|gift|禮物|regalo|cadeau|regalo|贈り物|선물
zh-TW|adjective|healthy|健康|sano|en bonne santé|sano|健康な|건강한
zh-TW|noun|traffic|交通|tráfico|circulation|traffico|交通|교통
zh-TW|noun|season|季節|estación|saison|stagione|季節|계절
zh-TW|noun|city|城市|ciudad|ville|città|都市|도시
zh-TW|adjective|convenient|方便|práctico|pratique|comodo|便利な|편리한
zh-TW|verb|clean|打掃|limpiar|nettoyer|pulire|掃除する|청소하다
zh-TW|noun|exercise|運動|ejercicio|sport|sport|運動|운동
zh-TW|noun|news|新聞|noticias|actualités|notizie|ニュース|뉴스
zh-TW|noun|museum|博物館|museo|musée|museo|博物館|박물관
zh-TW|adjective|disappointed|失望|decepcionado|déçu|deluso|がっかりした|실망한
zh-TW|noun|cold|感冒|resfriado|rhume|raffreddore|風邪|감기
zh-TW|noun|photo|照片|foto|photo|foto|写真|사진
zh-TW|noun|kitchen|廚房|cocina|cuisine|cucina|台所|부엌
zh-TW|noun|key|鑰匙|llave|clé|chiave|鍵|열쇠
zh-TW|noun|fridge|冰箱|nevera|réfrigérateur|frigorifero|冷蔵庫|냉장고
zh-TW|noun|post office|郵局|correos|bureau de poste|ufficio postale|郵便局|우체국
zh-TW|noun|hospital|醫院|hospital|hôpital|ospedale|病院|병원
zh-TW|noun|plan|計畫|plan|projet|progetto|計画|계획
zh-TW|verb|move house|搬家|mudarse|déménager|traslocare|引っ越す|이사하다
zh-TW|verb|get lost|迷路|perderse|se perdre|perdersi|道に迷う|길을 잃다
zh-TW|verb|visit|參觀|visitar|visiter|visitare|見学する|견학하다
zh-TW|adjective|romantic|浪漫|romántico|romantique|romantico|ロマンチックな|낭만적인
zh-TW|adjective|hard|辛苦|duro|pénible|faticoso|つらい|고생스러운
zh-TW|adjective|complicated|複雜|complicado|compliqué|complicato|複雑な|복잡한
zh-TW|adjective|simple|簡單|sencillo|simple|semplice|簡単な|간단한
zh-TW|adjective|clean|乾淨|limpio|propre|pulito|きれいな|깨끗한
zh-TW|adjective|dangerous|危險|peligroso|dangereux|pericoloso|危ない|위험한
zh-TW|adjective|interesting|有趣|interesante|intéressant|interessante|おもしろい|재미있는
zh-TW|adjective|angry|生氣|enfadado|fâché|arrabbiato|怒った|화난
zh-TW|verb|be afraid|害怕|tener miedo|avoir peur|avere paura|怖がる|무서워하다
zh-TW|verb|worry|擔心|preocuparse|s'inquiéter|preoccuparsi|心配する|걱정하다
zh-TW|verb|celebrate|慶祝|celebrar|fêter|festeggiare|祝う|축하하다
zh-TW|verb|invite|邀請|invitar|inviter|invitare|招く|초대하다
zh-TW|verb|introduce|介紹|presentar|présenter|presentare|紹介する|소개하다
zh-TW|verb|practise|練習|practicar|s'entraîner|esercitarsi|練習する|연습하다
zh-TW|noun|competition|比賽|competición|compétition|gara|試合|경기
zh-TW|noun|holiday|假期|vacaciones|vacances|vacanze|休暇|휴가
zh-TW|noun|luggage|行李|equipaje|bagages|bagaglio|荷物|짐
zh-TW|noun|map|地圖|mapa|carte|mappa|地図|지도
zh-TW|noun|shoes|鞋子|zapatos|chaussures|scarpe|くつ|신발
zh-TW|noun|umbrella|雨傘|paraguas|parapluie|ombrello|傘|우산
zh-TW|noun|bank|銀行|banco|banque|banca|銀行|은행
zh-TW|noun|park|公園|parque|parc|parco|公園|공원
zh-TW|noun|resilience|韌性|resiliencia|résilience|resilienza|しなやかな強さ|회복 탄력성
zh-TW|noun|responsibility|責任|responsabilidad|responsabilité|responsabilità|責任|책임
zh-TW|noun|efficiency|效率|eficiencia|efficacité|efficienza|効率|효율
zh-TW|noun|contradiction|矛盾|contradicción|contradiction|contraddizione|つじつまが合わないこと|모순
zh-TW|verb|compromise|妥協|transigir|transiger|scendere a compromessi|歩み寄る|타협하다
zh-TW|verb|hesitate|猶豫|dudar|hésiter|esitare|ためらう|망설이다
zh-TW|verb|persist|堅持|perseverar|persévérer|perseverare|やり通す|버티다
zh-TW|adjective|modest|謙虛|modesto|modeste|modesto|謙虚な|겸손한
zh-TW|verb|cherish|珍惜|valorar|chérir|apprezzare|大切にする|아끼다
zh-TW|verb|respect|尊重|respetar|respecter|rispettare|尊重する|존중하다
zh-TW|verb|tolerate|包容|tolerar|tolérer|tollerare|受け入れる|포용하다
zh-TW|noun|influence|影響|influencia|influence|influenza|影響|영향
zh-TW|noun|challenge|挑戰|desafío|défi|sfida|挑戦|도전
zh-TW|noun|promise|承諾|promesa|promesse|promessa|約束|약속
zh-TW|noun|balance|平衡|equilibrio|équilibre|equilibrio|バランス|균형
zh-TW|noun|misunderstanding|誤會|malentendido|malentendu|malinteso|誤解|오해
zh-TW|verb|complain|抱怨|quejarse|se plaindre|lamentarsi|文句を言う|불평하다
zh-TW|adjective|curious|好奇|curioso|curieux|curioso|好奇心旺盛な|호기심 많은
zh-TW|noun|tradition|傳統|tradición|tradition|tradizione|伝統|전통
zh-TW|noun|competition|競爭|competencia|concurrence|concorrenza|競争|경쟁
zh-TW|adjective|independent|獨立|independiente|indépendant|indipendente|自立した|독립적인
zh-TW|noun|creativity|創意|creatividad|créativité|creatività|アイデア|창의
zh-TW|noun|value|價值|valor|valeur|valore|価値|가치
zh-TW|verb|be grateful|感激|agradecer|être reconnaissant|essere grato|感謝する|감사하다
zh-TW|verb|miss|懷念|añorar|regretter|rimpiangere|懐かしむ|그리워하다
zh-TW|verb|adapt|適應|adaptarse|s'adapter|adattarsi|適応する|적응하다
zh-TW|verb|waste|浪費|desperdiciar|gaspiller|sprecare|無駄にする|낭비하다
zh-TW|adjective|cautious|謹慎|prudente|prudent|prudente|慎重な|신중한
zh-TW|verb|encourage|鼓勵|animar|encourager|incoraggiare|励ます|격려하다
zh-TW|noun|evidence|證據|prueba|preuve|prova|証拠|증거
zh-TW|noun|achievement|成就|logro|réussite|successo|業績|성취
zh-TW|noun|pressure|壓力|presión|pression|pressione|ストレス|스트레스
zh-TW|noun|attitude|態度|actitud|attitude|atteggiamento|態度|태도
zh-TW|noun|phenomenon|現象|fenómeno|phénomène|fenomeno|現象|현상
zh-TW|verb|trust|信任|confiar|faire confiance|fidarsi|信頼する|믿다
zh-TW|verb|forgive|原諒|perdonar|pardonner|perdonare|許す|용서하다
zh-TW|verb|sacrifice|犧牲|sacrificar|sacrifier|sacrificare|犠牲にする|희생하다
zh-TW|verb|protect|保護|proteger|protéger|proteggere|守る|보호하다
zh-TW|verb|adjust|調整|ajustar|ajuster|regolare|調節する|조절하다
zh-TW|verb|communicate|溝通|comunicarse|communiquer|comunicare|意思疎通する|소통하다
zh-TW|verb|analyse|分析|analizar|analyser|analizzare|分析する|분석하다
zh-TW|verb|predict|預測|predecir|prédire|prevedere|予測する|예측하다
zh-TW|adjective|strict|嚴格|estricto|strict|severo|厳しい|엄격한
zh-TW|adjective|honest|誠實|honesto|honnête|onesto|正直な|정직한
zh-TW|adjective|optimistic|樂觀|optimista|optimiste|ottimista|楽観的な|낙관적인
zh-TW|adjective|pessimistic|悲觀|pesimista|pessimiste|pessimista|悲観的な|비관적인
zh-TW|adjective|proactive|積極|proactivo|dynamique|intraprendente|積極的な|적극적인
zh-TW|adjective|calm|冷靜|sereno|calme|calmo|冷静な|침착한
zh-TW|adjective|lonely|寂寞|solo|seul|solo|さびしい|쓸쓸한
zh-TW|adjective|ashamed|慚愧|avergonzado|honteux|vergognoso|恥ずかしい|부끄러운
zh-TW|noun|advantage|優勢|ventaja|avantage|vantaggio|強み|우위
zh-TW|noun|prejudice|偏見|prejuicio|préjugé|pregiudizio|先入観|편견
zh-TW|noun|aspiration|志願|aspiración|aspiration|aspirazione|志望|희망
zh-TW|noun|crisis|危機|crisis|crise|crisi|危機|위기
zh-TW|noun|trend|趨勢|tendencia|tendance|tendenza|動向|추세
zh-TW|noun|resources|資源|recursos|ressources|risorse|資源|자원
zh-TW|noun|right|權利|derecho|droit|diritto|権利|권리
zh-TW|noun|duty|義務|deber|devoir|dovere|義務|의무
zh-TW|noun|custom|習俗|costumbre|coutume|usanza|風習|풍습
zh-TW|noun|ideal|理想|ideal|idéal|ideale|理想|이상
zh-TW|verb|weigh up|斟酌|sopesar|peser|soppesare|熟考する|숙고하다
zh-TW|noun|bottleneck|瓶頸|cuello de botella|goulot d'étranglement|collo di bottiglia|ボトルネック|병목
zh-TW|noun|first signs|端倪|indicios|prémices|avvisaglie|兆し|실마리
zh-TW|noun|turning point|契機|punto de inflexión|tournant|svolta|きっかけ|계기
zh-TW|verb|brew|醞釀|gestarse|mûrir|maturare|醸成する|무르익다
zh-TW|verb|expound|闡述|exponer|exposer|illustrare|詳述する|상술하다
zh-TW|noun|metaphor|隱喻|metáfora|métaphore|metafora|隠喩|은유
zh-TW|verb|fathom|揣摩|intuir|deviner|intuire|推し量る|헤아리다
zh-TW|adjective|harsh|苛刻|severo|sévère|severo|過酷な|가혹한
zh-TW|verb|go through the motions|敷衍|cumplir por cumplir|bâcler|fare alla meno peggio|お茶を濁す|얼버무리다
zh-TW|adjective|frank|坦率|franco|franc|franco|率直な|솔직한
zh-TW|noun|regret|遺憾|pesar|regret|rammarico|心残り|유감
zh-TW|adjective|wistful|惆悵|melancólico|mélancolique|malinconico|物悲しい|서글픈
zh-TW|verb|long for|憧憬|anhelar|aspirer à|agognare|憧れる|동경하다
zh-TW|verb|settle|沉澱|asentarse|décanter|sedimentare|落ち着く|가라앉다
zh-TW|adjective|meticulous|縝密|meticuloso|méticuleux|meticoloso|緻密な|치밀한
zh-TW|noun|rapport|默契|complicidad|complicité|intesa|阿吽の呼吸|호흡
zh-TW|noun|crux|癥結|quid|nœud|nodo|問題の核心|핵심
zh-TW|verb|weigh|權衡|sopesar|soupeser|ponderare|天秤にかける|저울질하다
zh-TW|verb|avoid|迴避|evitar|éviter|evitare|避ける|회피하다
zh-TW|verb|shroud|籠罩|envolver|envelopper|avvolgere|立ちこめる|뒤덮다
zh-TW|noun|transformation|蛻變|transformación|métamorphose|metamorfosi|変身|탈바꿈
zh-TW|verb|yearn for|嚮往|anhelar|aspirer à|anelare|切望する|갈망하다
zh-TW|verb|interpret|詮釋|interpretar|interpréter|interpretare|解釈する|해석하다
zh-TW|verb|nurture|薰陶|formar|imprégner|plasmare|感化される|감화되다
zh-TW|noun|vicissitudes|滄桑|vicisitudes|vicissitudes|vicissitudini|世の移り変わり|풍상
zh-TW|adjective|persistent|執著|perseverante|persévérant|ostinato|ひたむきな|집요한
zh-TW|adjective|dispirited|頹廢|abatido|abattu|abbattuto|退廃的な|퇴폐적인
zh-TW|adjective|stingy|吝嗇|tacaño|avare|avaro|けちな|인색한
zh-TW|noun|fallacy|謬誤|falacia|erreur|fallacia|誤り|오류
zh-TW|adjective|open-minded|豁達|de mente abierta|large d'esprit|di larghe vedute|おおらかな|활달한
zh-TW|adjective|tactful|婉轉|delicado|délicat|garbato|婉曲な|완곡한
zh-TW|adjective|reserved|拘謹|cohibido|guindé|impacciato|堅苦しい|딱딱한
zh-TW|adjective|reckless|莽撞|imprudente|téméraire|avventato|無鉄砲な|무모한
zh-TW|adjective|shy|靦腆|tímido|timide|timido|はにかみ屋の|수줍은
zh-TW|adjective|depressed|蕭條|deprimido|morose|stagnante|不景気な|불경기의
zh-TW|adjective|tedious|繁瑣|engorroso|fastidieux|macchinoso|煩雑な|번거로운
zh-TW|adjective|dazed|恍惚|aturdido|hébété|stordito|うっとりした|몽롱한
zh-TW|verb|mediate|斡旋|mediar|servir de médiateur|mediare|仲介する|중재하다
zh-TW|verb|curb|遏止|frenar|enrayer|arginare|食い止める|막다
zh-TW|verb|discard|摒棄|desechar|rejeter|scartare|捨て去る|버리다
zh-TW|verb|draw on|汲取|extraer|puiser|attingere|吸収する|흡수하다
zh-TW|noun|self-cultivation|涵養|temple|tenue|equilibrio interiore|教養|교양
zh-TW|noun|depth|底蘊|trasfondo|richesse profonde|spessore|奥深さ|깊이
zh-TW|verb|scrutinize|端詳|observar con detenimiento|examiner|scrutare|しげしげと見る|찬찬히 보다
zh-TW|verb|comfort|撫慰|consolar|consoler|consolare|慰める|위로하다
zh-TW|verb|exaggerate|渲染|exagerar|exagérer|enfatizzare|誇張する|과장하다
zh-TW|verb|pass down|傳承|transmitir|transmettre|tramandare|受け継ぐ|계승하다
zh-TW|adjective|paradoxical|弔詭|paradójico|paradoxal|paradossale|逆説的な|역설적인
zh-TW|noun|predicament|窘境|aprieto|impasse|impiccio|苦境|곤경
zh-TW|adjective|biased|偏頗|parcial|partial|parziale|偏った|편파적인
zh-TW|verb|be in tune|契合|encajar|s'accorder|essere in sintonia|合致する|들어맞다
zh-TW|verb|waste time|蹉跎|desperdiciar el tiempo|perdre son temps|perdere tempo|むだに過ごす|허송세월하다
zh-TW|noun|reverie|遐想|ensoñación|rêverie|fantasticheria|夢想|공상
zh-TW|noun|pity|憐憫|compasión|pitié|pietà|哀れみ|연민
zh-TW|noun|solace|慰藉|consuelo|réconfort|conforto|慰め|위안
zh-TW|verb|squander|揮霍|derrochar|dilapider|sperperare|浪費する|탕진하다
zh-TW|verb|spur on|鞭策|espolear|aiguillonner|spronare|鞭撻する|채찍질하다
zh-TW|verb|polish one's words|推敲|pulir|peaufiner|limare|推敲する|퇴고하다
zh-TW|noun|discrimination|歧視|discriminación|discrimination|discriminazione|差別|차별
zh-TW|phrase|master thoroughly|融會貫通|dominar a fondo|maîtriser parfaitement|padroneggiare a fondo|融会貫通|융회관통
zh-TW|phrase|concise|言簡意賅|conciso|concis|conciso|簡潔明瞭|간결명료
zh-TW|phrase|imperceptible influence|潛移默化|influencia sutil|influence insensible|influenza impercettibile|知らず知らずの感化|잠이묵화
zh-TW|phrase|gild the lily|畫蛇添足|pasarse de rosca|en faire trop|strafare|蛇足|사족
zh-TW|phrase|needless worry|杞人憂天|preocupación infundada|inquiétude infondée|preoccupazione infondata|杞憂|기우
zh-TW|phrase|wait for luck|守株待兔|esperar a que caiga del cielo|attendre que ça tombe du ciel|aspettare la manna dal cielo|株を守る|수주대토
zh-TW|phrase|cast pearls before swine|對牛彈琴|echar margaritas a los cerdos|donner de la confiture aux cochons|dare perle ai porci|馬の耳に念仏|쇠귀에 경 읽기
zh-TW|phrase|better late than never|亡羊補牢|más vale tarde que nunca|mieux vaut tard que jamais|meglio tardi che mai|亡羊補牢|망양보뢰
zh-TW|phrase|blessing in disguise|塞翁失馬|no hay mal que por bien no venga|à quelque chose malheur est bon|non tutto il male vien per nuocere|塞翁が馬|새옹지마
zh-TW|phrase|burn one's boats|破釜沉舟|quemar las naves|brûler ses vaisseaux|bruciarsi i ponti alle spalle|背水の陣|배수진
zh-TW|phrase|endure hardship|臥薪嘗膽|soportar penurias|endurer les épreuves|stringere i denti|臥薪嘗胆|와신상담
zh-TW|phrase|give up halfway|半途而廢|abandonar a medias|abandonner en cours de route|mollare a metà strada|中途半端|중도 포기
zh-TW|phrase|have a plan|胸有成竹|tenerlo todo pensado|avoir un plan|avere tutto in mente|成算がある|흉유성죽
zh-TW|phrase|overnight success|一鳴驚人|éxito repentino|succès fulgurant|successo improvviso|一躍有名になる|일명경인
zh-TW|phrase|infer the rest|舉一反三|deducir el resto|en déduire le reste|dedurre il resto|一を聞いて十を知る|거일반삼
zh-TW|phrase|with one accord|不約而同|al unísono|d'un commun accord|all'unisono|期せずして一致|약속이나 한 듯
zh-TW|phrase|late bloomer|大器晚成|triunfador tardío|réussite tardive|successo tardivo|大器晩成|대기만성
zh-TW|phrase|rigid thinking|刻舟求劍|rigidez mental|rigidité d'esprit|rigidità mentale|舟に刻みて剣を求む|각주구검
zh-TW|phrase|narrow-minded|井底之蛙|estrecho de miras|esprit étroit|di vedute ristrette|井の中の蛙|우물 안 개구리
zh-TW|phrase|wishful thinking|望梅止渴|consuelo ilusorio|consolation illusoire|illusione consolatoria|望梅止渇|망매해갈
zh-TW|phrase|self-contradictory|自相矛盾|contradictorio|contradictoire|contraddittorio|矛盾|자가당착
zh-TW|phrase|pupil surpasses master|青出於藍|el alumno supera al maestro|l'élève dépasse le maître|l'allievo supera il maestro|出藍の誉れ|청출어람
zh-TW|phrase|twist the truth|指鹿為馬|tergiversar la verdad|travestir la vérité|stravolgere la verità|鹿を馬と言う|지록위마
zh-TW|phrase|fair-weather fan|葉公好龍|afición fingida|amour de façade|amore di facciata|口先だけの好み|엽공호룡
zh-TW|phrase|borrowed authority|狐假虎威|autoridad prestada|autorité d'emprunt|autorità presa in prestito|虎の威を借る狐|호가호위
zh-TW|phrase|stand out|鶴立雞群|destacar|se démarquer|distinguersi|掃き溜めに鶴|군계일학
zh-TW|phrase|extremes meet|物極必反|los extremos se tocan|les extrêmes se touchent|gli estremi si toccano|満つれば欠ける|물극필반
zh-TW|phrase|the truth comes out|水落石出|la verdad sale a la luz|la vérité éclate|la verità viene a galla|真相が明らかになる|진상이 드러나다
zh-TW|phrase|penetrating|入木三分|agudo|pénétrant|penetrante|鋭い洞察|입목삼분
zh-TW|phrase|indomitable|百折不撓|indomable|indomptable|indomito|不撓不屈|불요불굴
zh-TW|phrase|kill two birds with one stone|一舉兩得|matar dos pájaros de un tiro|faire d'une pierre deux coups|prendere due piccioni con una fava|一石二鳥|일거양득
zh-TW|phrase|half-hearted|三心二意|indeciso|indécis|indeciso|優柔不断|이랬다저랬다
zh-TW|phrase|all kinds|五花八門|de todo tipo|de toutes sortes|di ogni genere|多種多様|각양각색
zh-TW|phrase|on tenterhooks|七上八下|con el alma en vilo|dans tous ses états|sulle spine|気が気でない|안절부절
zh-TW|phrase|a drop in the ocean|九牛一毛|una gota en el océano|une goutte d'eau dans la mer|una goccia nel mare|九牛の一毛|구우일모
zh-TW|phrase|flawless|十全十美|perfecto|parfait|perfetto|完全無欠|완전무결
zh-TW|phrase|hanging by a thread|千鈞一髮|pender de un hilo|ne tenir qu'à un fil|appeso a un filo|危機一髪|위기일발
zh-TW|phrase|foolproof|萬無一失|infalible|infaillible|infallibile|万全|만무일실
zh-TW|phrase|finishing touch|畫龍點睛|toque final|touche finale|tocco finale|画竜点睛|화룡점정
zh-TW|phrase|address the root cause|對症下藥|atacar la raíz|s'attaquer à la racine|agire alla radice|原因に即した対策|대증하약
zh-TW|phrase|timely help|雪中送炭|ayuda oportuna|aide providentielle|aiuto provvidenziale|救いの手|설중송탄
zh-TW|phrase|icing on the cake|錦上添花|la guinda del pastel|la cerise sur le gâteau|la ciliegina sulla torta|錦上花を添える|금상첨화
zh-TW|phrase|after rain comes sunshine|苦盡甘來|después de la tormenta llega la calma|après la pluie, le beau temps|dopo la tempesta torna il sereno|苦あれば楽あり|고진감래
zh-TW|phrase|plain sailing|一帆風順|viento en popa|sans encombre|tutto liscio|順風満帆|순풍에 돛 단 듯
zh-TW|phrase|fall into place|水到渠成|caer por su propio peso|couler de source|venire da sé|機が熟す|수도거성
zh-TW|phrase|prepare for a rainy day|未雨綢繆|prevenir|prévenir|prevenire|備えあれば憂いなし|유비무환
zh-TW|phrase|bury one's head in the sand|掩耳盜鈴|esconder la cabeza|faire l'autruche|fare lo struzzo|頭隠して尻隠さず|엄이도령
zh-TW|phrase|teach a fish to swim|班門弄斧|enseñar al que sabe|apprendre à un vieux singe à faire des grimaces|insegnare ai gatti ad arrampicarsi|釈迦に説法|공자 앞에서 문자 쓰기
zh-TW|phrase|quick-witted|對答如流|respuesta fácil|répartie|pronto nella risposta|立て板に水|청산유수
zh-TW|phrase|fail an exam|名落孫山|suspender|échouer|essere bocciato|不合格|낙방
zh-TW|phrase|miss the big picture|盲人摸象|ver solo una parte|ne voir qu'une partie|vedere solo una parte|群盲象を評す|장님 코끼리 만지기
zh-TW|phrase|armchair strategist|紙上談兵|pura teoría|théorie pure|pura teoria|机上の空論|탁상공론
zh-TW|phrase|more haste, less speed|拔苗助長|vísteme despacio que tengo prisa|hâte-toi lentement|chi va piano va sano e va lontano|助長|알묘조장
zh-TW|phrase|fickle|朝三暮四|voluble|inconstant|volubile|朝三暮四|조삼모사
zh-TW|phrase|move mountains|愚公移山|mover montañas|déplacer des montagnes|spostare le montagne|愚公山を移す|우공이산
zh-TW|phrase|make up the numbers|濫竽充數|hacer bulto|faire nombre|fare numero|員数合わせ|남우충수
zh-TW|phrase|once bitten, twice shy|驚弓之鳥|gato escaldado del agua fría huye|chat échaudé craint l'eau froide|can scottato teme l'acqua fredda|羹に懲りて膾を吹く|경궁지조
zh-TW|phrase|share the same fate|唇亡齒寒|correr la misma suerte|partager le même sort|condividere la stessa sorte|唇亡びて歯寒し|순망치한
zh-TW|phrase|straw in the wind|一葉知秋|señal reveladora|signe avant-coureur|segnale premonitore|一葉落ちて天下の秋を知る|일엽지추
zh-TW|phrase|restless|心猿意馬|inquieto|agité|irrequieto|気もそぞろ|심원의마
es|noun|trip|旅行|viaje|voyage|viaggio|旅|여행
es|noun|luggage|行李|equipaje|bagages|bagaglio|荷物|짐
es|noun|library|圖書館|biblioteca|bibliothèque|biblioteca|図書館|도서관
es|noun|birthday|生日|cumpleaños|anniversaire|compleanno|誕生日|생일
es|noun|breakfast|早餐|desayuno|petit-déjeuner|colazione|朝ごはん|아침 식사
es|noun|pharmacy|藥局|farmacia|pharmacie|farmacia|薬局|약국
es|noun|neighbour|鄰居|vecino|voisin|vicino|隣人|이웃
es|noun|mountain|山|montaña|montagne|montagna|山|산
es|noun|umbrella|雨傘|paraguas|parapluie|ombrello|傘|우산
es|noun|interview|面試|entrevista|entretien|colloquio|面接|인터뷰
es|verb|rent|租|alquilar|louer|affittare|借りる|빌리다
es|verb|make the most of|善用|aprovechar|profiter de|approfittare|活用する|활용하다
es|verb|get up early|早起|madrugar|se lever tôt|alzarsi presto|早起きする|일찍 일어나다
es|adjective|angry|生氣的|enfadado|fâché|arrabbiato|怒った|화난
es|adjective|simple|簡單的|sencillo|simple|semplice|簡単な|간단한
es|adjective|dangerous|危險的|peligroso|dangereux|pericoloso|危険な|위험한
es|noun|noise|噪音|ruido|bruit|rumore|騒音|소음
es|noun|taste|味道|sabor|goût|sapore|味|맛
es|noun|gift|禮物|regalo|cadeau|regalo|贈り物|선물
es|noun|recipe|食譜|receta|recette|ricetta|レシピ|요리법
es|noun|timetable|時間表|horario|horaire|orario|時間割|시간표
es|noun|memory|回憶|recuerdo|souvenir|ricordo|思い出|추억
es|noun|custom|習俗|costumbre|coutume|usanza|習慣|관습
es|verb|save|存錢|ahorrar|économiser|risparmiare|貯金する|저축하다
es|noun|move|搬家|mudanza|déménagement|trasloco|引っ越し|이사
es|noun|tree|樹|árbol|arbre|albero|木|나무
es|noun|handkerchief|手帕|pañuelo|mouchoir|fazzoletto|ハンカチ|손수건
es|noun|lamp|燈|lámpara|lampe|lampada|ランプ|램프
es|noun|lift|電梯|ascensor|ascenseur|ascensore|エレベーター|엘리베이터
es|noun|garden|花園|jardín|jardin|giardino|庭|정원
es|noun|pillow|枕頭|almohada|oreiller|cuscino|枕|베개
es|noun|street|街道|calle|rue|strada|通り|거리
es|verb|cook|烹飪|cocinar|cuisiner|cucinare|料理する|요리하다
es|verb|share|分享|compartir|partager|condividere|分かち合う|나누다
es|adjective|tired|疲倦的|cansado|fatigué|stanco|疲れた|피곤한
es|adjective|boring|無聊的|aburrido|ennuyeux|noioso|退屈な|지루한
es|adjective|nervous|緊張的|nervioso|nerveux|nervoso|不安な|초조한
es|noun|castle|城堡|castillo|château|castello|城|성
es|noun|bird|鳥|pájaro|oiseau|uccello|鳥|새
es|noun|beach|海灘|playa|plage|spiaggia|浜辺|해변
es|noun|forest|森林|bosque|forêt|bosco|森|숲
es|noun|winter|冬天|invierno|hiver|inverno|冬|겨울
es|noun|spoon|湯匙|cuchara|cuillère|cucchiaio|スプーン|숟가락
es|noun|shirt|襯衫|camisa|chemise|camicia|シャツ|셔츠
es|noun|letter|信|carta|lettre|lettera|手紙|편지
es|noun|nurse|護理師|enfermero|infirmier|infermiere|看護師|간호사
es|noun|lawyer|律師|abogado|avocat|avvocato|弁護士|변호사
es|noun|postman|郵差|cartero|facteur|postino|郵便配達員|집배원
es|verb|win|贏|ganar|gagner|vincere|勝つ|이기다
es|verb|lose|失去|perder|perdre|perdere|失う|잃다
es|verb|forget|忘記|olvidar|oublier|dimenticare|忘れる|잊다
es|verb|cry|哭|llorar|pleurer|piangere|泣く|울다
es|verb|laugh|笑|reír|rire|ridere|笑う|웃다
es|adjective|expensive|昂貴的|caro|cher|caro|高い|비싼
es|adjective|clean|乾淨的|limpio|propre|pulito|きれいな|깨끗한
es|adjective|full|滿的|lleno|plein|pieno|いっぱいの|가득 찬
es|adjective|calm|平靜的|tranquilo|calme|tranquillo|穏やかな|평온한
es|noun|film|電影|película|film|film|映画|영화
es|noun|song|歌曲|canción|chanson|canzone|歌|노래
es|noun|music|音樂|música|musique|musica|音楽|음악
es|noun|longing|思念|añoranza|nostalgie|nostalgia|郷愁|그리움
es|noun|challenge|挑戰|desafío|défi|sfida|挑戦|도전
es|noun|commitment|承諾|compromiso|engagement|impegno|責務|의무
es|adjective|sustainable|永續的|sostenible|durable|sostenibile|持続可能な|지속 가능한
es|noun|gratitude|感激|agradecimiento|reconnaissance|gratitudine|感謝|감사
es|adjective|essential|不可或缺的|imprescindible|indispensable|indispensabile|不可欠な|필수적인
es|noun|coexistence|共處|convivencia|vivre-ensemble|convivenza|共生|공존
es|noun|surroundings|環境|entorno|environnement|ambiente|環境|주변 환경
es|noun|determination|決心|empeño|détermination|impegno|熱意|끈기
es|noun|hope|期待|ilusión|espoir|entusiasmo|期待|설렘
es|noun|development|發展|desarrollo|développement|sviluppo|発展|발전
es|noun|failure|失敗|fracaso|échec|fallimento|失敗|실패
es|noun|support|支持|apoyo|soutien|sostegno|支え|지지
es|noun|pride|驕傲|orgullo|fierté|orgoglio|誇り|자부심
es|noun|strike|罷工|huelga|grève|sciopero|ストライキ|파업
es|noun|salary|薪水|sueldo|salaire|stipendio|給料|월급
es|noun|deadline|期限|plazo|délai|scadenza|期限|기한
es|verb|reach|達到|alcanzar|atteindre|raggiungere|達する|이르다
es|verb|achieve|達成|lograr|réussir|riuscire|成し遂げる|이루다
es|verb|bear|忍受|soportar|supporter|sopportare|耐える|견디다
es|adjective|everyday|日常的|cotidiano|quotidien|quotidiano|日常の|일상적인
es|adjective|demanding|要求高的|exigente|exigeant|esigente|要求が厳しい|까다로운
es|noun|unexpected event|意外|imprevisto|imprévu|imprevisto|不測の事態|돌발 상황
es|noun|maturity|成熟|madurez|maturité|maturità|成熟|성숙
es|noun|shame|羞恥|vergüenza|honte|vergogna|恥|부끄러움
es|noun|unemployment|失業|desempleo|chômage|disoccupazione|失業|실업
es|noun|unease|不安|inquietud|inquiétude|inquietudine|不安|불안
es|noun|balance|平衡|equilibrio|équilibre|equilibrio|均衡|균형
es|noun|youth|青春|juventud|jeunesse|giovinezza|青春|젊음
es|noun|citizenship|公民身分|ciudadanía|citoyenneté|cittadinanza|市民権|시민권
es|noun|trust|信任|confianza|confiance|fiducia|信頼|신뢰
es|noun|effort|努力|esfuerzo|effort|sforzo|努力|노력
es|noun|inheritance|遺產|herencia|héritage|eredità|遺産|유산
es|noun|freedom|自由|libertad|liberté|libertà|自由|자유
es|noun|threat|威脅|amenaza|menace|minaccia|脅し|위협
es|noun|well-being|幸福|bienestar|bien-être|benessere|幸福|복지
es|noun|risk|風險|riesgo|risque|rischio|危険性|위험
es|noun|revenge|復仇|venganza|vengeance|vendetta|復讐|복수
es|noun|suspicion|懷疑|sospecha|soupçon|sospetto|疑い|의심
es|noun|sadness|悲傷|tristeza|tristesse|tristezza|悲しみ|슬픔
es|noun|inequality|不平等|desigualdad|inégalité|disuguaglianza|不平等|불평등
es|noun|harvest|收成|cosecha|récolte|raccolto|収穫|수확
es|verb|distrust|不信任|desconfiar|se méfier|diffidare|疑う|불신하다
es|verb|put up with|忍耐|aguantar|endurer|sopportare|我慢する|참다
es|verb|convince|說服|convencer|convaincre|convincere|説得する|설득하다
es|verb|promote|促進|fomentar|encourager|promuovere|促進する|장려하다
es|verb|reject|拒絕|rechazar|rejeter|rifiutare|拒む|거절하다
es|verb|overcome|克服|superar|surmonter|superare|乗り越える|극복하다
es|verb|find out|查明|averiguar|découvrir|scoprire|突き止める|알아내다
es|verb|waste|浪費|malgastar|gaspiller|sprecare|浪費する|낭비하다
es|adjective|exhausted|精疲力竭的|agotado|épuisé|esausto|くたくたの|녹초가 된
es|adjective|astonishing|驚人的|asombroso|étonnant|sorprendente|驚くべき|놀라운
es|adjective|guilty|有罪的|culpable|coupable|colpevole|有罪の|유죄의
es|adjective|scarce|稀少的|escaso|rare|scarso|乏しい|부족한
es|adjective|naive|天真的|ingenuo|naïf|ingenuo|うぶな|순진한
es|adjective|prudent|謹慎的|prudente|prudent|prudente|慎重な|신중한
es|adjective|stubborn|固執的|testarudo|têtu|testardo|頑固な|고집 센
es|adjective|lazy|懶惰的|vago|paresseux|pigro|怠け者の|게으른
es|adjective|brave|勇敢的|valiente|courageux|coraggioso|勇敢な|용감한
es|noun|stork|鸛|cigüeña|cigogne|cicogna|コウノトリ|황새
es|noun|uncertainty|不確定性|incertidumbre|incertitude|incertezza|不確かさ|불확실성
es|adjective|lost in thought|出神的|ensimismado|absorbé|assorto|物思いにふけった|생각에 잠긴
es|noun|after-dinner chat|飯後閒聊|sobremesa|discussion après le repas|chiacchierata a tavola|食後の団らん|식후의 담소
es|noun|sleeplessness|失眠|desvelo|insomnie|insonnia|徹夜の心づかい|노심초사
es|noun|contempt|輕視|menosprecio|mépris|disprezzo|軽視|경시
es|noun|outcome|結局|desenlace|dénouement|epilogo|結末|결말
es|verb|reconsider|反省|recapacitar|réfléchir|riconsiderare|考え直す|다시 생각하다
es|verb|glimpse|隱約看見|vislumbrar|entrevoir|intravedere|垣間見る|어렴풋이 보다
es|verb|appease|平息|apaciguar|apaiser|placare|なだめる|달래다
es|adjective|endearing|親切的|entrañable|attachant|caro|心温まる|정다운
es|adjective|crestfallen|垂頭喪氣的|cabizbajo|tête basse|a capo chino|うなだれた|고개 숙인
es|noun|disdain|輕蔑|desdén|dédain|sdegno|軽蔑|경멸
es|noun|zeal|熱忱|ahínco|ardeur|impegno|熱心さ|열성
es|noun|calm|寧靜|sosiego|sérénité|quiete|安らぎ|평온
es|noun|swaying|搖擺|vaivén|va-et-vient|andirivieni|浮き沈み|흔들림
es|noun|modesty|羞怯|pudor|pudeur|pudore|羞恥心|수치심
es|adjective|irrefutable|確鑿的|fehaciente|irréfutable|inconfutabile|確かな|확실한
es|verb|rectify|補救|subsanar|rectifier|rimediare|是正する|바로잡다
es|verb|entail|導致|acarrear|entraîner|comportare|招く|초래하다
es|noun|helplessness|無依無靠|desamparo|détresse|abbandono|寄る辺なさ|의지할 곳 없음
es|adjective|even-handed|公正的|ecuánime|impartial|equanime|公正な|공평한
es|noun|impetus|衝勁|ímpetu|élan|impeto|勢い|기세
es|verb|dwindle|減少|menguar|diminuer|diminuire|減る|줄어들다
es|noun|suspicion|猜疑|recelo|méfiance|diffidenza|疑念|의구심
es|adjective|stealthy|悄悄的|sigiloso|furtif|furtivo|ひそかな|은밀한
es|noun|tenacity|毅力|tesón|ténacité|tenacia|根気|끈기
es|noun|whirlwind|漩渦|vorágine|tourbillon|vortice|渦|소용돌이
es|noun|anxiety|焦慮|zozobra|angoisse|ansia|胸騒ぎ|조바심
es|noun|glimmer|跡象|atisbo|lueur|barlume|兆候|기미
es|adjective|gradual|逐漸的|paulatino|progressif|graduale|徐々の|점진적인
es|verb|hoard|囤積|acaparar|accaparer|accaparrare|独占する|독차지하다
es|noun|stress|壓迫感|agobio|accablement|angoscia|重圧感|압박감
es|adjective|deep-rooted|根深蒂固的|arraigado|enraciné|radicato|根強い|뿌리 깊은
es|noun|sultry weather|悶熱|bochorno|chaleur étouffante|afa|蒸し暑さ|무더위
es|noun|gossip|八卦|cotilleo|commérage|pettegolezzo|うわさ話|뒷담화
es|noun|discouragement|氣餒|desaliento|découragement|scoraggiamento|落胆|낙담
es|verb|overflow|溢出|desbordar|déborder|straripare|あふれる|넘치다
es|noun|waste|揮霍|despilfarro|gaspillage|sperpero|無駄遣い|낭비
es|noun|mess|糾紛|embrollo|imbroglio|pasticcio|もつれ|뒤죽박죽
es|adjective|inveterate|積習難改的|empedernido|invétéré|incallito|筋金入りの|고질적인
es|noun|crossroads|十字路口|encrucijada|carrefour|crocevia|岐路|갈림길
es|noun|fortitude|堅毅|entereza|force d'âme|fermezza|気丈さ|의연함
es|noun|lesson|教訓|escarmiento|leçon|lezione|こりごり|본보기
es|noun|din|巨響|estrépito|fracas|fragore|轟音|굉음
es|adjective|fleeting|短暫的|fugaz|fugace|fugace|つかの間の|순식간의
es|noun|weariness|厭倦|hastío|lassitude|tedio|うんざり|권태
es|adjective|lazy|懶散的|holgazán|fainéant|fannullone|怠惰な|게으른
es|adjective|unavoidable|無法避免的|ineludible|inéluctable|ineludibile|避けられない|불가피한
es|noun|boastfulness|吹噓|jactancia|vantardise|vanteria|自慢|허세
es|noun|lethargy|昏睡|letargo|léthargie|letargo|無気力|무기력
es|adjective|petty|小氣的|mezquino|mesquin|meschino|卑しい|쩨쩨한
es|noun|detail|細節|pormenor|détail|dettaglio|詳細|세부 사항
es|adjective|perceptive|敏銳的|perspicaz|perspicace|perspicace|鋭い|예리한
es|noun|joy|喜悅|regocijo|allégresse|gioia|歓喜|환희
es|noun|chink|縫隙|resquicio|interstice|spiraglio|隙間|틈새
es|noun|sorrow|苦惱|sinsabor|déboire|dispiacere|苦い思い|쓴맛
es|adjective|tenacious|堅韌的|tenaz|tenace|tenace|粘り強い|끈질긴
es|noun|background|背景|trasfondo|arrière-plan|sfondo|背景|배경
es|verb|foretell|預言|vaticinar|prédire|vaticinare|予言する|예언하다
es|verb|shake|搖晃|zarandear|secouer|strattonare|揺さぶる|뒤흔들다
es|adjective|ineffable|難以言喻的|inefable|ineffable|ineffabile|言いようのない|형언할 수 없는
es|adjective|ephemeral|短暫的|efímero|éphémère|effimero|はかない|덧없는
es|adjective|everlasting|永恆的|sempiterno|éternel|sempiterno|永遠の|영원한
es|adjective|inextricable|錯綜難解的|inextricable|inextricable|inestricabile|解きほぐせない|풀 수 없는
es|adjective|motley|繁雜斑駁的|abigarrado|bigarré|variopinto|ごちゃごちゃした|울긋불긋한
es|adjective|pure|純潔的|acendrado|pur|puro|純粋な|순수한
es|noun|fuss|大驚小怪|alharaca|esbroufe|scenata|大騒ぎ|호들갑
es|adjective|trivial|微不足道的|baladí|futile|futile|ささいな|하찮은
es|adjective|eminent|傑出的|conspicuo|éminent|insigne|著名な|뛰어난
es|noun|valour|英勇|denuedo|bravoure|valore|勇猛さ|용맹
es|noun|gift|饋贈|dádiva|don|dono|施し|선물
es|noun|substance|內涵|enjundia|substance|sostanza|真髄|알맹이
es|noun|epitome|典範|epítome|quintessence|epitome|典型|전형
es|noun|trifle|小玩意|fruslería|bagatelle|inezia|がらくた|하찮은 것
es|noun|gibberish|胡言亂語|galimatías|charabia|guazzabuglio|ちんぷんかんぷん|횡설수설
es|adjective|unexpected|出乎意料的|inopinado|inopiné|inopinato|思いがけない|뜻밖의
es|noun|flattery|奉承|lisonja|flatterie|lusinga|お世辞|아첨
es|noun|busybody|無賴小子|mequetrefe|freluquet|impiccione|青二才|얼간이
es|noun|trifle|瑣事|nimiedad|broutille|inezia|些事|사소한 일
es|noun|obstacle|阻礙|óbice|obstacle|ostacolo|支障|장애
es|adjective|faint-hearted|懦弱的|pusilánime|pusillanime|pusillanime|臆病な|소심한
es|noun|pipe dream|幻想|quimera|chimère|chimera|幻想|망상
es|noun|relish|竊喜|regodeo|délectation|compiacimento|ほくそ笑み|고소함
es|adjective|cryptic|晦澀難解的|sibilino|sibyllin|sibillino|謎めいた|알쏭달쏭한
es|adjective|taciturn|沉默寡言的|taciturno|taciturne|taciturno|無口な|과묵한
es|adjective|bountiful|極為肥沃的|ubérrimo|luxuriant|ubertoso|肥沃な|비옥한
es|noun|vehemence|激烈|vehemencia|véhémence|veemenza|激しさ|격렬함
es|adjective|wheedling|甜言蜜語的|zalamero|enjôleur|sdolcinato|猫なで声の|알랑거리는
es|adjective|insolent|放肆的|procaz|insolent|sfrontato|無礼な|무례한
es|verb|sidestep|迴避|soslayar|esquiver|eludere|回避する|회피하다
es|adjective|abstruse|深奧的|abstruso|abstrus|astruso|難解な|난해한
es|adjective|ill-fated|不祥的|aciago|funeste|infausto|不吉な|불운한
es|adjective|stern|嚴峻的|adusto|austère|burbero|いかめしい|근엄한
es|noun|arcane secret|奧祕|arcano|arcane|arcano|秘密|비밀
es|noun|bravado|大話|baladronada|fanfaronnade|spacconata|ほら|허풍
es|adjective|inexperienced|生手的|bisoño|novice|inesperto|未熟な|풋내기의
es|adjective|stingy|吝嗇的|cicatero|pingre|taccagno|しみったれた|짠
es|verb|infringe|違反|conculcar|bafouer|violare|侵害する|침해하다
es|noun|conspiracy|勾結|contubernio|collusion|combutta|結託|야합
es|noun|absurdity|荒唐事|dislate|ineptie|sproposito|たわごと|헛소리
es|adjective|illustrious|卓越的|egregio|illustre|egregio|傑出した|걸출한
es|noun|musing|空想|elucubración|élucubration|elucubrazione|こじつけ|억지 이론
es|adjective|concise|簡潔的|escueto|succinct|stringato|簡潔な|간결한
es|noun|foolishness|愚蠢|estulticia|sottise|stoltezza|愚かさ|어리석음
es|adjective|meagre|微薄的|exiguo|exigu|esiguo|わずかな|아주 적은
es|adjective|conceited|自負的|fatuo|fat|fatuo|うぬぼれた|자만한
es|noun|breath|氣息|hálito|souffle|alito|息吹|숨결
es|adjective|inane|空洞的|inane|inepte|inane|空虚な|공허한
es|adjective|iniquitous|極不公正的|inicuo|inique|iniquo|不当な|부당한
es|noun|balm|慰藉|lenitivo|baume|lenitivo|慰め|위안
es|adjective|mendacious|說謊的|mendaz|menteur|mendace|うそつきの|거짓된
es|adjective|unspeakable|罪大惡極的|nefando|abominable|nefando|忌まわしい|끔찍한
es|verb|cloud|使迷糊|obnubilar|obnubiler|obnubilare|曇らせる|흐리게 하다
es|noun|fuel|助長|pábulo|aliment|alimento|燃料|빌미
es|adjective|long-winded|冗長的|prolijo|prolixe|prolisso|冗長な|장황한
es|noun|hindrance|阻礙|rémora|frein|remora|足かせ|걸림돌
es|noun|slanderer|誹謗者|sicofante|sycophante|sicofante|おべっか使い|아첨꾼
es|noun|tribulation|苦難|tribulación|tribulation|tribolazione|苦難|시련
es|adjective|smug|洋洋得意的|ufano|fier|fiero|得意げな|의기양양한
es|verb|wound|挖苦|zaherir|blesser|ferire|なじる|헐뜯다
fr|noun|trip|旅行|viaje|voyage|viaggio|旅|여행
fr|noun|library|圖書館|biblioteca|bibliothèque|biblioteca|図書館|도서관
fr|noun|birthday|生日|cumpleaños|anniversaire|compleanno|誕生日|생일
fr|noun|bakery|麵包店|panadería|boulangerie|panetteria|パン屋|빵집
fr|verb|move house|搬家|mudarse|déménager|traslocare|引っ越す|이사하다
fr|verb|borrow|借|pedir prestado|emprunter|prendere in prestito|借りる|빌리다
fr|noun|umbrella|雨傘|paraguas|parapluie|ombrello|傘|우산
fr|noun|neighbourhood|街區|barrio|quartier|quartiere|地区|동네
fr|noun|appointment|約會|cita|rendez-vous|appuntamento|待ち合わせ|약속
fr|noun|health|健康|salud|santé|salute|健康|건강
fr|noun|party|派對|fiesta|fête|festa|パーティー|파티
fr|noun|gift|禮物|regalo|cadeau|regalo|プレゼント|선물
fr|noun|holidays|假期|vacaciones|vacances|vacanze|休暇|휴가
fr|noun|cake|蛋糕|pastel|gâteau|torta|ケーキ|케이크
fr|noun|window|窗戶|ventana|fenêtre|finestra|窓|창문
fr|noun|beach|海灘|playa|plage|spiaggia|浜辺|해변
fr|noun|forest|森林|bosque|forêt|foresta|森|숲
fr|noun|hospital|醫院|hospital|hôpital|ospedale|病院|병원
fr|noun|market|市場|mercado|marché|mercato|市場|시장
fr|noun|bird|鳥|pájaro|oiseau|uccello|鳥|새
fr|noun|memory|回憶|recuerdo|souvenir|ricordo|思い出|추억
fr|noun|advice|建議|consejo|conseil|consiglio|助言|조언
fr|noun|trade|職業|oficio|métier|mestiere|職業|직업
fr|verb|tell|講述|contar|raconter|raccontare|語る|이야기하다
fr|noun|alarm clock|鬧鐘|despertador|réveil|sveglia|目覚まし|자명종
fr|noun|grocery|雜貨店|tienda de comestibles|épicerie|drogheria|食料品店|식료품점
fr|noun|castle|城堡|castillo|château|castello|城|성
fr|noun|light|光|luz|lumière|luce|光|빛
fr|verb|forget|忘記|olvidar|oublier|dimenticare|忘れる|잊다
fr|noun|receipt|收據|recibo|reçu|ricevuta|レシート|영수증
fr|noun|lift|電梯|ascensor|ascenseur|ascensore|エレベーター|엘리베이터
fr|noun|bottle|瓶子|botella|bouteille|bottiglia|瓶|병
fr|noun|kitchen|廚房|cocina|cuisine|cucina|台所|부엌
fr|noun|knife|刀子|cuchillo|couteau|coltello|ナイフ|칼
fr|noun|scarf|圍巾|bufanda|écharpe|sciarpa|マフラー|목도리
fr|noun|cheese|起司|queso|fromage|formaggio|チーズ|치즈
fr|noun|garden|花園|jardín|jardin|giardino|庭|정원
fr|noun|glasses|眼鏡|gafas|lunettes|occhiali|眼鏡|안경
fr|noun|mountain|山|montaña|montagne|montagna|山|산
fr|noun|museum|博物館|museo|musée|museo|美術館|박물관
fr|noun|cloud|雲|nube|nuage|nuvola|雲|구름
fr|noun|storm|雷雨|tormenta|orage|temporale|嵐|뇌우
fr|noun|pharmacy|藥局|farmacia|pharmacie|farmacia|薬局|약국
fr|noun|wallet|皮夾|cartera|portefeuille|portafoglio|財布|지갑
fr|noun|river|河流|río|rivière|fiume|川|강
fr|noun|neighbour|鄰居|vecino|voisin|vicino|隣人|이웃
fr|adjective|noisy|吵鬧的|ruidoso|bruyant|rumoroso|うるさい|시끄러운
fr|adjective|tired|疲倦的|cansado|fatigué|stanco|疲れた|피곤한
fr|adjective|kind|親切的|amable|gentil|gentile|やさしい|상냥한
fr|adjective|happy|快樂的|feliz|heureux|felice|幸せな|행복한
fr|adjective|worried|擔心的|preocupado|inquiet|preoccupato|心配な|걱정스러운
fr|adjective|slow|慢的|lento|lent|lento|遅い|느린
fr|adjective|clean|乾淨的|limpio|propre|pulito|清潔な|깨끗한
fr|adjective|wild|野生的|salvaje|sauvage|selvatico|野生の|야생의
fr|verb|wait|等待|esperar|attendre|aspettare|待つ|기다리다
fr|verb|look for|尋找|buscar|chercher|cercare|探す|찾다
fr|verb|win|贏|ganar|gagner|vincere|勝つ|이기다
fr|verb|clean|清潔|limpiar|nettoyer|pulire|掃除する|청소하다
fr|verb|succeed|成功|tener éxito|réussir|riuscire|成功する|성공하다
fr|verb|smile|微笑|sonreír|sourire|sorridere|ほほえむ|미소 짓다
fr|noun|challenge|挑戰|desafío|défi|sfida|挑戦|도전
fr|noun|commitment|投入|compromiso|engagement|impegno|関与|참여
fr|noun|stake|利害關係|lo que está en juego|enjeu|posta in gioco|賭けられたもの|관건
fr|noun|volunteer|志工|voluntario|bénévole|volontario|ボランティア|자원봉사자
fr|noun|unemployment|失業|desempleo|chômage|disoccupazione|失業|실업
fr|noun|strike|罷工|huelga|grève|sciopero|ストライキ|파업
fr|adjective|sustainable|永續的|sostenible|durable|sostenibile|持続可能な|지속 가능한
fr|noun|misunderstanding|誤會|malentendido|malentendu|malinteso|誤解|오해
fr|noun|worry|憂慮|preocupación|inquiétude|preoccupazione|心配|걱정
fr|noun|pride|自豪|orgullo|fierté|orgoglio|誇り|자부심
fr|noun|gratitude|感激|gratitud|reconnaissance|riconoscenza|感謝|감사
fr|verb|convince|說服|convencer|convaincre|convincere|説得する|설득하다
fr|verb|reach|達到|alcanzar|atteindre|raggiungere|到達する|도달하다
fr|noun|heritage|遺產|patrimonio|patrimoine|patrimonio|遺産|유산
fr|adjective|daily|日常的|cotidiano|quotidien|quotidiano|日々の|일상의
fr|noun|success|成功|éxito|réussite|successo|成功|성공
fr|noun|ordeal|考驗|prueba|épreuve|prova|試練|시련
fr|noun|distrust|不信任|desconfianza|méfiance|diffidenza|不信|불신
fr|noun|relief|寬慰|alivio|soulagement|sollievo|安堵|안도
fr|noun|upheaval|劇變|trastorno|bouleversement|sconvolgimento|激変|격변
fr|noun|witness|證人|testigo|témoin|testimone|目撃者|목격자
fr|noun|rent|房租|alquiler|loyer|affitto|家賃|집세
fr|noun|work|作品|obra|œuvre|opera|作品|작품
fr|noun|knot|結|nudo|nœud|nodo|結び目|매듭
fr|noun|savings|儲蓄|ahorro|épargne|risparmio|貯金|저축
fr|verb|stroll|閒逛|pasear|flâner|gironzolare|ぶらつく|산책하다
fr|adjective|reliable|可靠的|fiable|fiable|affidabile|信頼できる|믿을 만한
fr|adjective|demanding|要求高的|exigente|exigeant|esigente|厳しい|까다로운
fr|adjective|weekly|每週的|semanal|hebdomadaire|settimanale|毎週の|매주의
fr|noun|traffic jam|塞車|atasco|embouteillage|ingorgo|渋滞|교통 체증
fr|verb|fit out|布置|acondicionar|aménager|sistemare|整備する|꾸미다
fr|verb|deepen|深入研究|profundizar|approfondir|approfondire|掘り下げる|심화하다
fr|verb|stammer|結巴|balbucear|bafouiller|farfugliare|口ごもる|더듬거리다
fr|verb|tinker|做手工修理|hacer bricolaje|bricoler|fare il fai da te|日曜大工をする|손수 고치다
fr|verb|neglect|忽略|descuidar|négliger|trascurare|怠る|소홀히 하다
fr|verb|give up|放棄|renunciar|renoncer|rinunciare|断念する|포기하다
fr|verb|daydream|做白日夢|soñar despierto|rêvasser|fantasticare|空想にふける|공상하다
fr|verb|overcome|克服|superar|surmonter|superare|克服する|극복하다
fr|adjective|welcoming|熱情好客的|acogedor|accueillant|accogliente|もてなしのよい|환대하는
fr|adjective|ambitious|有抱負的|ambicioso|ambitieux|ambizioso|野心的な|야심 찬
fr|adjective|warm|熱情的|cálido|chaleureux|caloroso|心温かい|따뜻한
fr|adjective|brave|勇敢的|valiente|courageux|coraggioso|勇敢な|용감한
fr|adjective|surprising|令人驚訝的|sorprendente|étonnant|sorprendente|驚くべき|놀라운
fr|adjective|clumsy|笨拙的|torpe|maladroit|goffo|不器用な|서투른
fr|adjective|stubborn|固執的|testarudo|têtu|testardo|頑固な|고집 센
fr|adjective|sensitive|敏感的|sensible|sensible|sensibile|敏感な|예민한
fr|noun|warning|警告|advertencia|avertissement|avvertimento|警告|경고
fr|noun|debate|辯論|debate|débat|dibattito|討論|토론
fr|noun|nightmare|惡夢|pesadilla|cauchemar|incubo|悪夢|악몽
fr|noun|skill|能力|competencia|compétence|competenza|能力|역량
fr|noun|belief|信仰|creencia|croyance|credenza|信念|믿음
fr|noun|deadline|期限|plazo|délai|scadenza|期限|기한
fr|noun|failure|失敗|fracaso|échec|fallimento|失敗|실패
fr|noun|investigation|調查|investigación|enquête|indagine|調査|조사
fr|noun|hope|希望|esperanza|espoir|speranza|希望|희망
fr|noun|habit|習慣|costumbre|habitude|abitudine|習慣|습관
fr|noun|shame|羞愧|vergüenza|honte|vergogna|恥|수치
fr|noun|leisure|休閒|ocio|loisir|svago|余暇|여가
fr|noun|landscape|風景|paisaje|paysage|paesaggio|風景|풍경
fr|noun|tenderness|溫柔|ternura|tendresse|tenerezza|優しさ|다정함
fr|adjective|ephemeral|短暫的|efímero|éphémère|effimero|はかない|덧없는
fr|adjective|equivocal|模稜兩可的|equívoco|équivoque|equivoco|どっちつかずの|애매한
fr|noun|offhandedness|漫不經心|desenvoltura|désinvolture|disinvoltura|無頓着さ|무심함
fr|adjective|inescapable|無法避免的|ineludible|inéluctable|ineluttabile|避けがたい|피할 수 없는
fr|noun|nonchalance|淡然|indolencia|nonchalance|noncuranza|平然とした態度|태연함
fr|noun|culture shock|異地新奇感|extrañamiento|dépaysement|spaesamento|異国情緒|낯선 곳의 설렘
fr|noun|craze|熱潮|furor|engouement|infatuazione|ブーム|열풍
fr|noun|weariness|倦怠|cansancio|lassitude|stanchezza|倦怠|권태
fr|verb|quiver|顫抖|estremecerse|frémir|fremere|震える|떨다
fr|noun|waste|浪費|despilfarro|gaspillage|spreco|浪費|낭비
fr|adjective|derisory|微不足道的|irrisorio|dérisoire|irrisorio|取るに足らない|보잘것없는
fr|verb|grope|摸索|tantear|tâtonner|brancolare|手探りする|더듬다
fr|adjective|comical|滑稽的|cómico|cocasse|buffo|滑稽な|우스꽝스러운
fr|noun|twist|波折|peripecia|péripétie|peripezia|波乱|우여곡절
fr|noun|grudge|怨恨|rencor|rancune|rancore|恨み|앙심
fr|adjective|sly|陰險的|taimado|sournois|subdolo|陰険な|음흉한
fr|noun|lull|暫時平靜|calma|accalmie|bonaccia|小康|소강
fr|noun|trickery|詭計|artimaña|fourberie|furfanteria|ずるさ|간계
fr|noun|kindness|善意|benevolencia|bienveillance|benevolenza|思いやり|호의
fr|noun|denouement|結局|desenlace|dénouement|epilogo|結末|결말
fr|adjective|entangled|受困的|enredado|empêtré|impelagato|はまり込んだ|얽매인
fr|noun|idleness|無所事事|ociosidad|désœuvrement|inattività|手持ちぶさた|무료함
fr|adjective|astounded|目瞪口呆的|boquiabierto|ébahi|sbalordito|あっけにとられた|어안이 벙벙한
fr|noun|hunger pang|突然的飢餓|hambre repentina|fringale|languorino|猛烈な空腹|허기
fr|noun|waste|浪費|desperdicio|gâchis|spreco|台無し|엉망
fr|adjective|haggard|驚慌失措的|despavorido|hagard|stravolto|うつろな|넋 나간
fr|adjective|mawkish|矯情的|empalagoso|mièvre|sdolcinato|甘ったるい|유치하게 달콤한
fr|noun|half-light|昏暗|penumbra|pénombre|penombra|薄暗がり|어스름
fr|adjective|preposterous|荒誕的|estrafalario|saugrenu|strampalato|突拍子もない|엉뚱한
fr|adjective|dilapidated|破舊的|vetusto|vétuste|fatiscente|老朽化した|낡은
fr|noun|relentlessness|執拗|empeño|acharnement|accanimento|執念|집념
fr|adjective|random|隨機的|aleatorio|aléatoire|aleatorio|偶然の|무작위의
fr|noun|ambiguity|模稜兩可|ambigüedad|ambiguïté|ambiguità|曖昧さ|모호함
fr|noun|self-assurance|沉著|aplomo|aplomb|sicurezza|落ち着き|침착함
fr|verb|stammer|結結巴巴地說|balbucear|balbutier|balbettare|どもる|더듬거리다
fr|noun|scrap|片段|fragmento|bribe|frammento|断片|조각
fr|noun|pipe dream|幻想|quimera|chimère|chimera|夢物語|망상
fr|noun|disarray|心慌意亂|desconcierto|désarroi|smarrimento|途方に暮れること|당황
fr|noun|excitement|沸騰|efervescencia|effervescence|fermento|沸き立ち|들썩임
fr|noun|wonder|驚嘆|asombro|émerveillement|meraviglia|驚嘆|경탄
fr|noun|hindrance|阻礙|traba|entrave|ostacolo|足かせ|족쇄
fr|noun|scope|規模|envergadura|envergure|portata|規模|규모
fr|verb|abound|大量湧現|abundar|foisonner|abbondare|満ちあふれる|넘쳐 나다
fr|adjective|frivolous|輕浮的|frívolo|frivole|frivolo|軽薄な|경박한
fr|noun|dread|揮之不去的恐懼|obsesión|hantise|ossessione|強迫観念|강박 관념
fr|noun|indolence|懶散|indolencia|indolence|indolenza|怠惰|나태
fr|noun|carefreeness|無憂無慮|despreocupación|insouciance|spensieratezza|のんきさ|태평함
fr|adjective|lucid|清醒的|lúcido|lucide|lucido|明晰な|명석한
fr|adjective|sullen|悶悶不樂的|taciturno|maussade|imbronciato|不機嫌な|시무룩한
fr|noun|nostalgia|懷舊|nostalgia|nostalgie|nostalgia|郷愁|향수
fr|adjective|obstinate|頑強的|obstinado|opiniâtre|ostinato|執拗な|집요한
fr|adjective|lasting|持久的|perenne|pérenne|perenne|永続的な|영속적인
fr|noun|tranquillity|寧靜|quietud|quiétude|quiete|静穏|평온
fr|verb|brood over|反覆思量|rumiar|ressasser|rimuginare|くよくよ考える|곱씹다
fr|noun|serenity|平靜|serenidad|sérénité|serenità|心の平穏|평정
fr|noun|solicitude|關懷|solicitud|sollicitude|premura|気づかい|배려
fr|verb|prevaricate|支吾搪塞|titubear|tergiverser|tergiversare|ぐずぐずする|우물쭈물하다
fr|adjective|colourful|生動粗獷的|pintoresco|truculent|colorito|痛快な|걸쭉한
fr|noun|vertigo|暈眩|vértigo|vertige|vertigine|めまい|현기증
fr|noun|zeal|熱忱|celo|zèle|zelo|熱意|열의
fr|adjective|unspeakable|難以言喻的|indecible|indicible|indicibile|言語に絶する|형언할 수 없는
fr|noun|serendipity|意外的幸運|serendipia|sérendipité|serendipità|セレンディピティ|뜻밖의 행운
fr|noun|procrastination|拖延|dilación|atermoiement|temporeggiamento|引き延ばし|지연
fr|noun|nonsense|荒唐話|pamplina|billevesée|frottola|たわごと|헛소리
fr|adjective|sly|狡猾相的|ladino|chafouin|sornione|こずるそうな|간사해 보이는
fr|noun|fancy|無稽之談|disparate|coquecigrue|fandonia|絵空事|허황된 생각
fr|adjective|rapturous|極盡讚美的|ditirámbico|dithyrambique|ditirambico|べたぼめの|극찬하는
fr|noun|fee|報酬|emolumento|émolument|emolumento|報酬|보수
fr|noun|gift of the gab|口若懸河|labia|faconde|parlantina|饒舌|달변
fr|noun|mismanagement|管理混亂|despilfarro|gabegie|sperpero|乱脈|방만
fr|adjective|hieratic|莊嚴的|hierático|hiératique|ieratico|厳かな|엄숙한
fr|noun|incompetence|無能|impericia|impéritie|imperizia|無能|무능
fr|noun|bragging|吹噓|jactancia|jactance|iattanza|大言壮語|호언장담
fr|noun|logorrhoea|喋喋不休|logorrea|logorrhée|logorrea|多弁|장광설
fr|adjective|matutinal|清晨的|matutino|matutinal|mattutino|早朝の|이른 아침의
fr|adjective|obsequious|諂媚的|obsequioso|obséquieux|ossequioso|卑屈な|비굴한
fr|noun|recantation|翻供|palinodia|palinodie|palinodia|前言撤回|변절
fr|adjective|pusillanimous|懦弱的|pusilánime|pusillanime|pusillanime|意気地なしの|소심한
fr|noun|gibe|嘲弄|burla|quolibet|frecciata|冷やかし|조롱
fr|noun|bluster|大話|fanfarronada|rodomontade|smargiassata|空いばり|허풍
fr|adjective|sprightly|活潑的|vivaracho|sémillant|brioso|はつらつとした|활기찬
fr|noun|flatterer|阿諛者|turiferario|thuriféraire|turiferario|太鼓持ち|아첨꾼
fr|adjective|grotesque|荒誕的|grotesco|ubuesque|grottesco|不条理な|부조리한
fr|noun|shame|羞恥|vergüenza|vergogne|vergogna|恥じらい|염치
fr|noun|zealot|狂熱支持者|adepto|zélateur|zelatore|熱烈な信奉者|열성 지지자
fr|adjective|abstruse|晦澀的|abstruso|abscons|astruso|難解な|난해한
fr|noun|acrimony|尖刻|acritud|acrimonie|acrimonia|辛辣さ|신랄함
fr|noun|circumlocution|拐彎抹角|circunloquio|circonlocution|circonlocuzione|回りくどい言い方|에두른 말
fr|adjective|irrepressible|無法抑制的|incontenible|incoercible|incoercibile|抑えきれない|억누를 수 없는
fr|noun|vicissitude|變遷|vicisitud|vicissitude|vicissitudine|栄枯盛衰|흥망성쇠
fr|noun|henchman|心腹|secuaz|affidé|tirapiedi|腹心|심복
fr|noun|gobbledygook|莫名其妙的話|galimatías|amphigouri|guazzabuglio|意味不明な文|횡설수설
fr|noun|apophthegm|格言|apotegma|apophtegme|apoftegma|警句|경구
fr|noun|assembly|賢人會|areópago|aréopage|areopago|賢人会議|현인 회의
fr|adjective|cantankerous|暴躁陰鬱的|atrabiliario|atrabilaire|atrabiliare|気難しい|까다롭고 침울한
fr|noun|banter|玩笑話|chanza|badinage|scherzo|軽口|농담
fr|noun|coterie|小圈子|cenáculo|cénacle|cenacolo|同人サークル|동인 모임
fr|noun|pitfall|陷阱|trampa|chausse-trappe|trabocchetto|落とし穴|함정
fr|adjective|succinct|簡明的|compendioso|compendieux|compendioso|簡にして要を得た|간결하고 완전한
fr|noun|lust|貪慾|concupiscencia|concupiscence|concupiscenza|情欲|욕정
fr|noun|decay|衰敗|decadencia|déliquescence|decadenza|退廃|쇠퇴
fr|noun|devotion|鍾愛|predilección|dilection|predilezione|慈しみ|애정
fr|verb|quibble|斤斤計較|sutilizar|ergoter|cavillare|屁理屈をこねる|트집 잡다
fr|noun|showing off|虛張聲勢|fanfarronería|esbroufe|millanteria|はったり|허세
fr|adjective|fallacious|虛假的|falaz|fallacieux|fallace|欺瞞的な|기만적인
fr|noun|boastfulness|吹牛|fanfarronería|forfanterie|spacconeria|ほら吹き|허풍
fr|adjective|mocking|嘲諷的|burlón|goguenard|beffardo|冷やかすような|빈정대는
fr|noun|braggart|吹牛者|fanfarrón|hâbleur|sbruffone|ほら吹き男|허풍쟁이
fr|adjective|unfading|永不凋謝的|inmarcesible|immarcescible|immarcescibile|不朽の|시들지 않는
fr|noun|negligence|疏忽|desidia|incurie|incuria|怠慢|태만
fr|adjective|soothing|撫慰的|lenitivo|lénifiant|lenitivo|なだめるような|달래는 듯한
fr|noun|maieutics|產婆術|mayéutica|maïeutique|maieutica|産婆術|산파술
fr|noun|presumption|狂妄|presunción|outrecuidance|tracotanza|傲慢|오만
fr|noun|panegyric|頌詞|panegírico|panégyrique|panegirico|賛辞|찬사
fr|noun|plethora|過多|plétora|pléthore|pletora|過剰|과잉
fr|adjective|verbose|冗長的|prolijo|prolixe|prolisso|冗漫な|장황한
fr|adjective|sibylline|玄妙難解的|sibilino|sibyllin|sibillino|謎めいた|알쏭달쏭한
fr|noun|informer|告密者|sicofante|sycophante|sicofante|密告者|밀고자
fr|noun|miracle worker|行奇蹟者|taumaturgo|thaumaturge|taumaturgo|奇跡を起こす人|기적을 행하는 사람
fr|adjective|irresolute|光說不練的|veleidoso|velléitaire|velleitario|口先だけの|마음만 앞서는
it|noun|trip|旅行|viaje|voyage|viaggio|旅|여행
it|noun|library|圖書館|biblioteca|bibliothèque|biblioteca|図書館|도서관
it|noun|birthday|生日|cumpleaños|anniversaire|compleanno|誕生日|생일
it|noun|breakfast|早餐|desayuno|petit-déjeuner|colazione|朝食|아침 식사
it|noun|pharmacy|藥局|farmacia|pharmacie|farmacia|薬局|약국
it|noun|umbrella|雨傘|paraguas|parapluie|ombrello|傘|우산
it|noun|interview|面試|entrevista|entretien|colloquio|面接|면접
it|verb|rent|租|alquilar|louer|affittare|借りる|세내다
it|verb|make the most of|善用|aprovechar|profiter de|approfittare|活用する|활용하다
it|noun|alarm clock|鬧鐘|despertador|réveil|sveglia|目覚まし時計|자명종
it|adjective|angry|生氣的|enfadado|fâché|arrabbiato|怒った|화난
it|adjective|simple|簡單的|sencillo|simple|semplice|簡単な|간단한
it|adjective|dangerous|危險的|peligroso|dangereux|pericoloso|危険な|위험한
it|noun|noise|噪音|ruido|bruit|rumore|騒音|소음
it|noun|taste|味道|sabor|goût|sapore|味|맛
it|noun|gift|禮物|regalo|cadeau|regalo|贈り物|선물
it|noun|recipe|食譜|receta|recette|ricetta|レシピ|요리법
it|noun|timetable|時間表|horario|horaire|orario|時刻表|시간표
it|noun|memory|回憶|recuerdo|souvenir|ricordo|思い出|추억
it|noun|habit|習慣|costumbre|habitude|abitudine|習慣|습관
it|verb|save|存錢|ahorrar|économiser|risparmiare|節約する|절약하다
it|noun|move|搬家|mudanza|déménagement|trasloco|引っ越し|이사
it|noun|tree|樹|árbol|arbre|albero|木|나무
it|noun|handkerchief|手帕|pañuelo|mouchoir|fazzoletto|ハンカチ|손수건
it|noun|city|城市|ciudad|ville|città|都市|도시
it|noun|coffee|咖啡|café|café|caffè|コーヒー|커피
it|noun|university|大學|universidad|université|università|大学|대학교
it|noun|mountain|山|montaña|montagne|montagna|山|산
it|noun|neighbour|鄰居|vecino|voisin|vicino|隣人|이웃
it|noun|lift|電梯|ascensor|ascenseur|ascensore|エレベーター|엘리베이터
it|noun|glass|玻璃杯|vaso|verre|bicchiere|グラス|유리잔
it|noun|bottle|瓶子|botella|bouteille|bottiglia|瓶|병
it|noun|spoon|湯匙|cuchara|cuillère|cucchiaio|スプーン|숟가락
it|noun|cushion|靠墊|cojín|coussin|cuscino|クッション|쿠션
it|noun|window|窗戶|ventana|fenêtre|finestra|窓|창문
it|noun|garden|花園|jardín|jardin|giardino|庭|정원
it|noun|glasses|眼鏡|gafas|lunettes|occhiali|眼鏡|안경
it|noun|wallet|皮夾|cartera|portefeuille|portafoglio|財布|지갑
it|noun|beach|海灘|playa|plage|spiaggia|砂浜|해변
it|noun|station|車站|estación|gare|stazione|駅|역
it|noun|storm|暴風雨|tormenta|tempête|tempesta|嵐|폭풍
it|noun|river|河流|río|fleuve|fiume|川|강
it|noun|wood|樹林|bosque|bois|bosco|林|숲
it|noun|cloud|雲|nube|nuage|nuvola|雲|구름
it|adjective|sweet|甜的|dulce|sucré|dolce|甘い|달콤한
it|adjective|happy|快樂的|feliz|heureux|felice|幸せな|행복한
it|adjective|kind|親切的|amable|gentil|gentile|親切な|친절한
it|adjective|slow|慢的|lento|lent|lento|遅い|느린
it|adjective|clean|乾淨的|limpio|propre|pulito|清潔な|깨끗한
it|adjective|tired|疲倦的|cansado|fatigué|stanco|疲れた|피곤한
it|adjective|calm|平靜的|tranquilo|calme|tranquillo|落ち着いた|평온한
it|verb|wait|等待|esperar|attendre|aspettare|待つ|기다리다
it|verb|look for|尋找|buscar|chercher|cercare|探す|찾다
it|verb|forget|忘記|olvidar|oublier|dimenticare|忘れる|잊다
it|verb|learn|學習|aprender|apprendre|imparare|学ぶ|배우다
it|verb|clean|清潔|limpiar|nettoyer|pulire|きれいにする|청소하다
it|verb|smile|微笑|sonreír|sourire|sorridere|ほほえむ|미소 짓다
it|verb|win|贏|ganar|gagner|vincere|勝つ|이기다
it|noun|virtue|美德|virtud|vertu|virtù|美徳|미덕
it|other|therefore|因此|por eso|c'est pourquoi|perciò|だから|그러므로
it|noun|nostalgia|懷舊|nostalgia|nostalgie|nostalgia|郷愁|향수
it|noun|challenge|挑戰|desafío|défi|sfida|挑戦|도전
it|noun|commitment|投入|compromiso|engagement|impegno|取り組み|노력
it|adjective|sustainable|永續的|sostenible|durable|sostenibile|持続可能な|지속 가능한
it|noun|gratitude|感激|gratitud|gratitude|gratitudine|感謝の気持ち|감사
it|adjective|essential|不可或缺的|imprescindible|indispensable|indispensabile|欠かせない|없어서는 안 될
it|noun|living together|同住|convivencia|cohabitation|convivenza|同居|동거
it|noun|environment|環境|medio ambiente|environnement|ambiente|自然環境|환경
it|noun|strike|罷工|huelga|grève|sciopero|ストライキ|파업
it|noun|salary|薪水|sueldo|salaire|stipendio|給料|월급
it|noun|deadline|期限|plazo|échéance|scadenza|締め切り|마감
it|verb|reach|達到|alcanzar|atteindre|raggiungere|たどり着く|도달하다
it|verb|succeed|成功|lograr|réussir|riuscire|うまくいく|성공하다
it|verb|bear|忍受|soportar|supporter|sopportare|我慢する|견디다
it|adjective|daily|日常的|cotidiano|quotidien|quotidiano|日常的な|일상적인
it|adjective|demanding|要求高的|exigente|exigeant|esigente|要求の多い|까다로운
it|noun|unexpected event|意外|imprevisto|imprévu|imprevisto|予期せぬ出来事|돌발 상황
it|noun|maturity|成熟|madurez|maturité|maturità|成熟|성숙
it|noun|shame|羞恥|vergüenza|honte|vergogna|恥ずかしさ|창피함
it|noun|unemployment|失業|desempleo|chômage|disoccupazione|失業|실업
it|noun|restlessness|不安|inquietud|inquiétude|inquietudine|不安|불안
it|noun|balance|平衡|equilibrio|équilibre|equilibrio|バランス|균형
it|noun|youth|青春|juventud|jeunesse|gioventù|青春時代|청춘
it|noun|citizenship|公民身分|ciudadanía|citoyenneté|cittadinanza|国籍|시민권
it|noun|pride|驕傲|orgullo|fierté|orgoglio|誇り|자부심
it|noun|relief|寬慰|alivio|soulagement|sollievo|安心|안도
it|noun|failure|失敗|fracaso|échec|fallimento|失敗|실패
it|noun|support|支持|apoyo|soutien|sostegno|支援|지지
it|adjective|reliable|可靠的|fiable|fiable|affidabile|頼りになる|믿을 만한
it|noun|commuter|通勤族|viajero diario|navetteur|pendolare|通勤者|통근자
it|noun|trust|信任|confianza|confiance|fiducia|信頼|신뢰
it|noun|effort|努力|esfuerzo|effort|sforzo|努力|노력
it|noun|inheritance|遺產|herencia|héritage|eredità|遺産|유산
it|noun|freedom|自由|libertad|liberté|libertà|自由|자유
it|noun|threat|威脅|amenaza|menace|minaccia|脅威|위협
it|noun|well-being|幸福|bienestar|bien-être|benessere|健やかさ|행복
it|noun|risk|風險|riesgo|risque|rischio|リスク|위험
it|noun|revenge|復仇|venganza|vengeance|vendetta|仕返し|복수
it|noun|suspicion|懷疑|sospecha|soupçon|sospetto|疑惑|의심
it|noun|sadness|悲傷|tristeza|tristesse|tristezza|悲しさ|슬픔
it|noun|inequality|不平等|desigualdad|inégalité|disuguaglianza|格差|불평등
it|noun|harvest|收成|cosecha|récolte|raccolto|取り入れ|수확
it|verb|distrust|不信任|desconfiar|se méfier|diffidare|信用しない|불신하다
it|verb|resist|抵抗|resistir|résister|resistere|抵抗する|저항하다
it|verb|convince|說服|convencer|convaincre|convincere|納得させる|설득하다
it|verb|promote|促進|promover|promouvoir|promuovere|推進する|장려하다
it|verb|refuse|拒絕|rechazar|refuser|rifiutare|断る|거절하다
it|verb|overcome|克服|superar|surmonter|superare|越える|극복하다
it|verb|discover|發現|descubrir|découvrir|scoprire|見つける|발견하다
it|verb|waste|浪費|desperdiciar|gaspiller|sprecare|むだにする|허비하다
it|adjective|exhausted|精疲力竭的|agotado|épuisé|esausto|疲れ果てた|지친
it|adjective|astounding|驚人的|asombroso|stupéfiant|stupefacente|驚異的な|놀라운
it|adjective|guilty|有罪的|culpable|coupable|colpevole|罪のある|유죄의
it|adjective|scarce|稀少的|escaso|rare|scarso|乏しい|부족한
it|adjective|naive|天真的|ingenuo|naïf|ingenuo|世間知らずの|순진한
it|adjective|prudent|謹慎的|prudente|prudent|prudente|用心深い|신중한
it|adjective|stubborn|固執的|testarudo|têtu|testardo|意固地な|고집 센
it|adjective|lazy|懶惰的|perezoso|paresseux|pigro|ものぐさな|게으른
it|adjective|brave|勇敢的|valiente|courageux|coraggioso|勇ましい|용감한
it|noun|stork|鸛|cigüeña|cigogne|cicogna|コウノトリ|황새
it|noun|foresight|遠見|clarividencia|clairvoyance|lungimiranza|先見の明|선견지명
it|noun|uncertainty|不確定性|incertidumbre|incertitude|incertezza|不確実さ|불확실성
it|noun|yearning|痛苦的思念|añoranza|langueur|struggimento|切なさ|애타는 그리움
it|noun|blunder|誤判|equivocación|méprise|abbaglio|見当違い|착각
it|noun|device|妙招|artimaña|astuce|accorgimento|工夫|요령
it|noun|quibble|吹毛求疵|sutileza|argutie|cavillo|揚げ足取り|트집
it|noun|familiarity|熟練|soltura|aisance|dimestichezza|慣れ|친숙함
it|noun|grace|優雅|gracia|grâce|garbo|品のよさ|품위
it|noun|delay|遲疑|demora|atermoiement|indugio|ためらい|지체
it|noun|flattery|誘惑|halago|flatterie|lusinga|甘言|유혹
it|noun|melancholy|憂鬱|melancolía|mélancolie|malinconia|憂愁|우수
it|noun|nonchalance|漠不關心|despreocupación|nonchalance|noncuranza|無関心|무관심
it|noun|obstinacy|固執|obstinación|obstination|ostinazione|強情|고집
it|noun|composure|沉穩|serenidad|calme|pacatezza|穏やかさ|차분함
it|noun|reluctance|不情願|reticencia|réticence|riluttanza|気乗りしないこと|내키지 않음
it|noun|dismay|沮喪|desconsuelo|découragement|sconforto|意気消沈|낙심
it|noun|light-heartedness|無憂無慮|despreocupación|insouciance|spensieratezza|気楽さ|천진함
it|noun|tenacity|毅力|tenacidad|ténacité|tenacia|粘り強さ|끈기
it|noun|commotion|騷動|alboroto|remue-ménage|trambusto|大騒動|소란
it|noun|boldness|自信滿滿|osadía|assurance|baldanza|大胆さ|자신만만함
it|verb|yearn for|嚮往|anhelar|caresser|vagheggiare|夢見る|동경하다
it|noun|zeal|熱忱|celo|zèle|zelo|熱心さ|열성
it|noun|consternation|驚愕|consternación|consternation|sgomento|愕然|경악
it|adjective|bizarre|古怪的|extraño|bizarre|bizzarro|奇妙な|기묘한
it|adjective|headstrong|倔強的|terco|entêté|caparbio|強情な|완고한
it|adjective|frank|坦率的|franco|franc|schietto|率直な|솔직한
it|adjective|bewildered|迷茫的|perdido|égaré|smarrito|途方に暮れた|길을 잃은
it|adjective|listless|提不起勁的|desganado|nonchalant|svogliato|やる気のない|의욕 없는
it|adjective|petty|小氣的|mezquino|mesquin|meschino|せこい|옹졸한
it|adjective|dazzling|耀眼的|deslumbrante|éblouissant|abbagliante|まぶしい|눈부신
it|verb|hoard|囤積|acaparar|accaparer|accaparrare|買い占める|사재기하다
it|noun|breathlessness|氣喘|jadeo|essoufflement|affanno|息苦しさ|숨 가쁨
it|adjective|deep-rooted|根深蒂固的|arraigado|enraciné|radicato|根付いた|뿌리 깊은
it|noun|sultriness|悶熱|bochorno|chaleur étouffante|afa|蒸し暑さ|무더위
it|noun|gossip|八卦|cotilleo|commérage|pettegolezzo|うわさ話|험담
it|noun|discouragement|氣餒|desaliento|découragement|scoramento|気落ち|낙심
it|verb|overflow|氾濫|desbordarse|déborder|straripare|氾濫する|범람하다
it|noun|waste|揮霍|despilfarro|gaspillage|sperpero|浪費|낭비
it|noun|tangle|糾結|maraña|enchevêtrement|groviglio|こんがらがり|엉킴
it|adjective|inveterate|積習難改的|empedernido|invétéré|incallito|常習の|상습적인
it|noun|crossroads|十字路口|encrucijada|carrefour|crocevia|十字路|교차로
it|noun|firmness|堅定|firmeza|fermeté|fermezza|毅然とした態度|단호함
it|noun|warning|告誡|advertencia|avertissement|ammonimento|戒め|훈계
it|noun|din|喧鬧聲|estruendo|vacarme|frastuono|喧騒|소음
it|adjective|fleeting|短暫的|fugaz|fugace|fugace|束の間の|덧없는
it|noun|tedium|厭倦|tedio|ennui|tedio|退屈|권태
it|noun|idler|懶骨頭|holgazán|fainéant|fannullone|怠け者|게으름뱅이
it|adjective|inescapable|無法避免的|ineludible|inéluctable|ineluttabile|免れない|피할 수 없는
it|noun|boasting|吹噓|jactancia|vantardise|millanteria|ほら|허풍
it|noun|lethargy|昏睡|letargo|léthargie|letargo|倦怠感|무기력
it|adjective|narrow-minded|小氣的|mezquino|mesquin|gretto|狭量な|인색한
it|noun|nuance|細微差別|matiz|nuance|sfumatura|陰影|뉘앙스
it|adjective|perceptive|敏銳的|perspicaz|perspicace|perspicace|目ざとい|예리한
it|noun|jubilation|歡騰|júbilo|liesse|tripudio|大喜び|환희
it|noun|glimmer|一線希望|resquicio|lueur|spiraglio|一筋の光|한 줄기 빛
it|noun|bitterness|苦澀|amargura|amertume|amarezza|苦さ|씁쓸함
it|noun|background|背景|fondo|fond|sottofondo|背景音|배경
it|verb|foretell|預言|vaticinar|prédire|vaticinare|予見する|예언하다
it|verb|yank|猛拉|tironear|tirailler|strattonare|ぐいと引く|홱 잡아당기다
it|adjective|aghast|驚呆的|atónito|stupéfait|sbigottito|呆然とした|아연실색한
it|adjective|ineffable|難以言喻的|inefable|ineffable|ineffabile|えも言われぬ|형언할 수 없는
it|noun|effortless grace|從容瀟灑|desenvoltura|désinvolture|sprezzatura|さりげなさ|꾸민 듯 안 꾸민 멋
it|verb|dazzle|使目眩|deslumbrar|éblouir|abbacinare|目をくらます|현혹하다
it|noun|sloth|怠惰|acidia|acédie|accidia|怠惰|나태
it|adjective|brisk|敏捷的|diligente|alerte|alacre|機敏な|재빠른
it|noun|convoluted reasoning|繞圈子的說法|enredo|circonvolution|arzigogolo|へりくつ|궤변
it|adjective|eccentric|古怪的|estrafalario|farfelu|bislacco|風変わりな|괴짜 같은
it|noun|arrogance|自大|soberbia|morgue|boria|うぬぼれ|거만
it|noun|frown|皺眉|ceño|froncement de sourcils|cipiglio|しかめっ面|찌푸린 얼굴
it|adjective|obsolete|過時的|desusado|désuet|desueto|廃れた|낡은
it|noun|epigone|模仿者|epígono|épigone|epigono|亜流|아류
it|adjective|fatuous|自負的|fatuo|fat|fatuo|愚かな|어리석은
it|noun|joy|歡欣|gozo|joie|gaudio|歓び|기쁨
it|noun|sloth|怯懦怠惰|desidia|veulerie|ignavia|無気力|무기력
it|adjective|unshakeable|不可動搖的|inconcuso|inébranlable|inconcusso|揺るぎない|확고부동한
it|adjective|self-evident|顯而易見的|de Perogrullo|évident|lapalissiano|自明の|뻔한
it|adjective|mellifluous|甜膩的|melifluo|mielleux|mellifluo|甘ったるい|감미로운
it|noun|wickedness|邪惡|maldad|méchanceté|nequizia|邪悪|사악
it|verb|cloud|使迷糊|obnubilar|obnubiler|obnubilare|曇らせる|흐리게 하다
it|noun|rebirth|重生|palingenesia|palingénésie|palingenesi|再生|재생
it|adjective|obstinate|執拗的|pertinaz|obstiné|pervicace|執拗な|끈질긴
it|noun|pomposity|自命不凡|prosopopeya|suffisance|prosopopea|尊大さ|거드름
it|noun|complaint|牢騷|queja|jérémiade|querimonia|泣き言|푸념
it|noun|arrogance|自以為是|altanería|suffisance|sicumera|うぬぼれた自信|과신
it|noun|sinecure|閒差|sinecura|sinécure|sinecura|閑職|한직
it|noun|arrogance|傲慢|soberbia|outrecuidance|tracotanza|傲岸|오만불손
it|adjective|fertile|肥沃的|ubérrimo|fertile|ubertoso|豊穣な|비옥한
it|noun|empty talk|空談|palabrería|verbiage|vaniloquio|無駄話|헛소리
it|adjective|boorish|粗野的|zafio|rustre|zotico|がさつな|촌스럽고 무례한
it|adjective|pleonastic|冗詞贅字的|pleonástico|pléonastique|pleonastico|冗語的な|군더더기의
it|noun|apathy|意志缺乏|abulia|aboulie|abulia|無為|의지 상실
it|noun|acrimony|尖刻|acritud|acrimonie|acrimonia|とげとげしさ|신랄함
it|adjective|icy|冰冷的|gélido|glacial|algido|凍てつく|얼어붙은
it|adjective|apodictic|不容置疑的|apodíctico|apodictique|apodittico|断定的な|단정적인
it|adjective|grim|板著臉的|adusto|revêche|arcigno|仏頂面の|뚱한
it|adjective|short-winded|氣喘的|jadeante|poussif|bolso|息切れした|숨찬
it|noun|cacophony|刺耳的噪音|cacofonía|cacophonie|cacofonia|不協和音|불협화음
it|adjective|quibbling|吹毛求疵的|quisquilloso|chicaneur|cavilloso|屁理屈っぽい|트집 잡기 좋아하는
it|noun|gluttony|暴飲暴食|crápula|ripaille|crapula|暴飲暴食|폭음폭식
it|noun|diatribe|猛烈抨擊|diatriba|diatribe|diatriba|痛烈な非難|독설
it|adjective|deadly|致命的|letal|funeste|esiziale|致命的な|치명적인
it|noun|eloquence|口才|facundia|faconde|facondia|弁舌|달변
it|adjective|faithless|背信的|pérfido|parjure|fedifrago|裏切りの|배신하는
it|adjective|vivid|生動傳神的|vívido|saisissant|icastico|生き生きとした|생생한
it|noun|ignominy|恥辱|ignominia|ignominie|ignominia|汚名|치욕
it|adjective|cowardly|懦弱的|cobarde|lâche|imbelle|腰抜けの|비겁한
it|adjective|inane|空洞的|inane|vain|inane|むなしい|공허한
it|adjective|affected|矯揉造作的|afectado|maniéré|lezioso|気取った|새침한
it|noun|lucubration|苦思冥想|elucubración|élucubration|lucubrazione|苦心の作|억지 이론
it|adjective|mendacious|說謊的|mendaz|mensonger|mendace|偽りの|거짓된
it|adjective|unspeakable|罪大惡極的|nefando|abominable|nefando|おぞましい|끔찍한
it|noun|oblivion|遺忘|olvido|oubli|oblio|忘却|망각
it|adjective|slavish|照本宣科的|servil|servile|pedissequo|追従的な|맹종하는
it|noun|insolence|傲慢無禮|insolencia|insolence|protervia|不遜|방자함
it|adjective|shrewd|睿智的|sagaz|sagace|sagace|聡明な|현명한
it|noun|serendipity|意外的幸運|serendipia|sérendipité|serendipità|偶然の幸運|뜻밖의 행운
it|noun|slanderer|誹謗者|sicofante|sycophante|sicofante|中傷者|중상모략가
it|adjective|dull-witted|愚鈍的|estólido|stupide|stolido|鈍い|아둔한
it|adjective|steadfast|堅定不移的|inquebrantable|inébranlable|tetragono|不屈の|굳건한
it|adjective|dreary|陰沉的|sombrío|morne|uggioso|うっとうしい|음침한
ja|noun|trip|旅行|viaje|voyage|viaggio|旅行|여행
ja|noun|experience|經驗|experiencia|expérience|esperienza|経験|경험
ja|noun|habit|習慣|hábito|habitude|abitudine|習慣|습관
ja|noun|promise|約定|promesa|promesse|promessa|約束|약속
ja|noun|preparation|準備|preparación|préparation|preparazione|準備|준비
ja|noun|weather|天氣|tiempo|temps|tempo|天気|날씨
ja|noun|hobby|嗜好|afición|passe-temps|passatempo|趣味|취미
ja|noun|opinion|意見|opinión|avis|opinione|意見|의견
ja|noun|explanation|說明|explicación|explication|spiegazione|説明|설명
ja|noun|contact|聯絡|contacto|contact|contatto|連絡|연락
ja|noun|plan|預定|plan|programme|programma|予定|예정
ja|noun|caution|小心|cuidado|attention|attenzione|注意|주의
ja|noun|relief|放心|tranquilidad|soulagement|sollievo|安心|안심
ja|noun|worry|擔心|preocupación|inquiétude|preoccupazione|心配|걱정
ja|adjective|well|有精神|animado|en forme|in forma|元気|건강한
ja|adjective|kind|親切|amable|gentil|gentile|親切|친절한
ja|adjective|simple|簡單|sencillo|simple|semplice|簡単|간단한
ja|adjective|precious|珍貴的|valioso|précieux|prezioso|大切|소중한
ja|adjective|convenient|方便|práctico|pratique|comodo|便利|편리한
ja|adjective|a pity|可惜|una lástima|dommage|peccato|残念|아쉬운
ja|adjective|fun|快樂的|divertido|amusant|divertente|楽しい|즐거운
ja|adjective|gentle|溫柔的|tierno|doux|dolce|優しい|다정한
ja|adjective|rare|稀奇的|raro|rare|raro|珍しい|드문
ja|adjective|busy|忙碌的|ocupado|occupé|occupato|忙しい|바쁜
ja|adjective|lonely|寂寞的|solo|seul|solo|寂しい|외로운
ja|adjective|embarrassed|不好意思|avergonzado|gêné|imbarazzato|恥ずかしい|부끄러운
ja|adjective|nostalgic|懷念的|nostálgico|nostalgique|nostalgico|懐かしい|그리운
ja|adjective|warm|溫暖的|templado|doux|tiepido|暖かい|따뜻한
ja|adjective|dangerous|危險的|peligroso|dangereux|pericoloso|危ない|위험한
ja|verb|collect|收集|reunir|rassembler|raccogliere|集める|모으다
ja|verb|deliver|送到|entregar|livrer|consegnare|届ける|전하다
ja|verb|compare|比較|comparar|comparer|confrontare|比べる|비교하다
ja|verb|choose|挑選|elegir|choisir|scegliere|選ぶ|고르다
ja|verb|continue|繼續|continuar|continuer|continuare|続ける|계속하다
ja|verb|help|幫忙|ayudar|aider|aiutare|手伝う|돕다
ja|verb|make it in time|來得及|llegar a tiempo|être à l'heure|fare in tempo|間に合う|제시간에 대다
ja|verb|get lost;hesitate|迷路;猶豫|perderse;dudar|se perdre;hésiter|perdersi;esitare|迷う|헤매다
ja|verb|get used to|習慣於|acostumbrarse|s'habituer|abituarsi|慣れる|익숙해지다
ja|verb|remember|記住|recordar|retenir|ricordare|覚える|기억하다
ja|verb|tell;convey|傳達|transmitir|transmettre|trasmettere|伝える|전하다
ja|noun|failure|失敗|fracaso|échec|fallimento|失敗|실패
ja|noun|success|成功|éxito|réussite|successo|成功|성공
ja|noun|effort|努力|esfuerzo|effort|impegno|努力|노력
ja|noun|nature|大自然|naturaleza|nature|natura|自然|자연
ja|noun|season|季節|estación|saison|stagione|季節|계절
ja|noun|map|地圖|mapa|carte|mappa|地図|지도
ja|noun|luggage|行李|equipaje|bagages|bagaglio|荷物|짐
ja|noun|cooking|料理|cocina|cuisine|cucina|料理|요리
ja|noun|scenery|景色|paisaje|paysage|paesaggio|景色|경치
ja|noun|programme|節目|programa|émission|programma|番組|프로그램
ja|noun|neighbourhood|附近|vecindario|voisinage|vicinato|近所|이웃
ja|noun|recently|最近|últimamente|récemment|ultimamente|最近|최근
ja|noun|future|將來|futuro|avenir|futuro|将来|장래
ja|noun|feeling|心情|sentimiento|sentiment|sentimento|気持ち|기분
ja|noun|memory|回憶|recuerdo|souvenir|ricordo|思い出|추억
ja|noun|work|工作|trabajo|travail|lavoro|仕事|일
ja|noun|festival|祭典|fiesta popular|fête|festa popolare|お祭り|축제
ja|noun|souvenir|伴手禮|recuerdo|souvenir|souvenir|お土産|기념품
ja|noun|train|電車|tren|train|treno|電車|전철
ja|noun|ticket|車票|billete|billet|biglietto|切符|표
ja|noun|responsibility|責任|responsabilidad|responsabilité|responsabilità|責任|책임
ja|noun|efficiency|效率|eficiencia|efficacité|efficienza|効率|효율
ja|noun|contradiction|矛盾|contradicción|contradiction|contraddizione|矛盾|모순
ja|noun|environment|環境|medio ambiente|environnement|ambiente|環境|환경
ja|noun|influence|影響|influencia|influence|influenza|影響|영향
ja|noun|value|價值|valor|valeur|valore|価値|가치
ja|noun|judgement|判斷|juicio|jugement|giudizio|判断|판단
ja|noun|ingenuity|巧思|ingenio|astuce|ingegno|工夫|궁리
ja|noun|restraint|客氣|reparo|retenue|riguardo|遠慮|사양
ja|noun|patience|忍耐|aguante|patience|sopportazione|我慢|참음
ja|noun|challenge|挑戰|desafío|défi|sfida|挑戦|도전
ja|noun|goal|目標|meta|objectif|obiettivo|目標|목표
ja|noun|condition|條件|condición|condition|condizione|条件|조건
ja|noun|situation|情況|situación|situation|situazione|状況|상황
ja|noun|cause|原因|causa|cause|causa|原因|원인
ja|noun|result|結果|resultado|résultat|risultato|結果|결과
ja|noun|impression|印象|impresión|impression|impressione|印象|인상
ja|noun|imagination|想像|imaginación|imagination|immaginazione|想像|상상
ja|noun|gratitude|感謝|gratitud|gratitude|gratitudine|感謝|감사
ja|noun|trust|信賴|confianza|confiance|fiducia|信頼|신뢰
ja|noun|nervousness|緊張|nervios|trac|tensione|緊張|긴장
ja|noun|excitement|興奮|emoción|excitation|eccitazione|興奮|흥분
ja|noun|criticism|批評|crítica|critique|critica|批判|비판
ja|noun|debate|議論|debate|débat|dibattito|議論|논의
ja|noun|negotiation|交涉|negociación|négociation|trattativa|交渉|교섭
ja|noun|proposal|提議|propuesta|proposition|proposta|提案|제안
ja|noun|change|變化|cambio|changement|cambiamento|変化|변화
ja|noun|development|發展|desarrollo|développement|sviluppo|発展|발전
ja|noun|solution|解決|solución|solution|soluzione|解決|해결
ja|noun|understanding|理解|comprensión|compréhension|comprensione|理解|이해
ja|adjective|vague|模糊的|ambiguo|ambigu|ambiguo|曖昧|애매한
ja|adjective|complicated|複雜的|complicado|compliqué|complicato|複雑|복잡한
ja|adjective|honest|誠實的|honesto|honnête|onesto|正直|정직한
ja|adjective|frank;open|坦率的|sincero|franc|schietto|素直|순순한
ja|adjective|valuable|貴重的|valioso|précieux|prezioso|貴重|귀중한
ja|adjective|serious|嚴重的|grave|grave|grave|深刻|심각한
ja|adjective|rich;abundant|豐富的|abundante|riche|ricco|豊か|풍부한
ja|adjective|calm|平穩的|apacible|paisible|sereno|穏やか|온화한
ja|adjective|fresh|新鮮的|fresco|frais|fresco|新鮮|신선한
ja|adjective|concrete|具體的|concreto|concret|concreto|具体的|구체적
ja|adjective|proactive|積極的|activo|actif|attivo|積極的|적극적
ja|verb|give up|放棄|rendirse|renoncer|rinunciare|諦める|포기하다
ja|verb|encourage|鼓勵|animar|encourager|incoraggiare|励ます|격려하다
ja|verb|give way|讓|ceder|céder|cedere|譲る|양보하다
ja|verb|make sure|確認|comprobar|vérifier|verificare|確かめる|확인하다
ja|verb|raise|培育|criar|élever|crescere|育てる|기르다
ja|verb|support|支撐|apoyar|soutenir|sostenere|支える|받치다
ja|verb|express|表達|expresar|exprimer|esprimere|表す|나타내다
ja|verb|admit|承認|reconocer|reconnaître|riconoscere|認める|인정하다
ja|verb|avoid|避開|evitar|éviter|evitare|避ける|피하다
ja|verb|seek|尋求|buscar|rechercher|cercare|求める|구하다
ja|verb|give|給予|dar|donner|dare|与える|주다
ja|verb|prepare for|防備|prevenir|se préparer|premunirsi|備える|대비하다
ja|verb|worry|煩惱|preocuparse|se tracasser|tormentarsi|悩む|고민하다
ja|verb|be surprised|驚訝|sorprenderse|être surpris|stupirsi|驚く|놀라다
ja|noun|misunderstanding|誤會|malentendido|méprise|equivoco|勘違い|착각
ja|noun|excuse|藉口|excusa|excuse|scusa|言い訳|변명
ja|noun|consultation|商量|consulta|conseil|consulto|相談|상담
ja|noun|attitude|態度|actitud|attitude|atteggiamento|態度|태도
ja|noun|tradition|傳統|tradición|tradition|tradizione|伝統|전통
ja|noun|consideration|斟酌|consideración|prise en compte|ponderazione|斟酌|참작
ja|noun|compromise|妥協|acuerdo|compromis|compromesso|妥協|타협
ja|noun|inner conflict|內心掙扎|conflicto interior|tiraillement|conflitto interiore|葛藤|갈등
ja|noun|contribution|貢獻|contribución|contribution|contributo|貢献|공헌
ja|noun|grasp|掌握|comprensión|maîtrise|padronanza|把握|파악
ja|noun|tendency|傾向|tendencia|tendance|tendenza|傾向|경향
ja|noun|background|背景|trasfondo|contexte|sfondo|背景|배경
ja|noun|grounds|根據|fundamento|fondement|fondamento|根拠|근거
ja|noun|concept|概念|concepto|concept|concetto|概念|개념
ja|noun|abstraction|抽象|abstracción|abstraction|astrazione|抽象|추상
ja|noun|premise|前提|premisa|prémisse|premessa|前提|전제
ja|noun|insight|洞察|perspicacia|perspicacité|intuizione|洞察|통찰
ja|noun|view|見解|parecer|point de vue|parere|見解|견해
ja|noun|prejudice|偏見|prejuicio|préjugé|pregiudizio|偏見|편견
ja|noun|trend|風氣|tendencia|courant|tendenza|風潮|풍조
ja|noun|sign;omen|徵兆|indicio|signe avant-coureur|segnale|兆し|조짐
ja|noun|turning point|契機|ocasión|déclic|occasione|契機|계기
ja|noun|threat|威脅|amenaza|menace|minaccia|脅威|위협
ja|noun|sacrifice|犧牲|sacrificio|sacrifice|sacrificio|犠牲|희생
ja|adjective|modest|謙虛的|humilde|humble|umile|謙虚|겸허한
ja|adjective|tolerant|寬容的|tolerante|tolérant|tollerante|寛容|관대한
ja|adjective|careful|慎重的|prudente|prudent|prudente|慎重|신중한
ja|adjective|stubborn|頑固的|terco|têtu|testardo|頑固|완고한
ja|adjective|delicate|纖細的|delicado|délicat|delicato|繊細|섬세한
ja|adjective|ingenious|巧妙的|ingenioso|habile|abile|巧妙|교묘한
ja|adjective|marked|顯著的|notable|marqué|marcato|顕著|현저한
ja|phrase|hazy|曖昧模糊|nebuloso|flou|nebuloso|曖昧模糊|애매모호
ja|adjective|graceful;clean|乾脆的|digno|digne|dignitoso|潔い|깨끗한
ja|adjective|remarkable|顯著的|notable|remarquable|notevole|著しい|두드러진
ja|adjective|confusing|容易混淆的|confuso|prêtant à confusion|che si confonde|紛らわしい|헷갈리는
ja|adjective|frustrating|令人著急的|exasperante|agaçant|snervante|もどかしい|답답한
ja|verb|urge|促使|instar|inciter|sollecitare|促す|재촉하다
ja|verb|block|阻擋|impedir|entraver|ostacolare|阻む|가로막다
ja|verb|cultivate|培養|cultivar|cultiver|coltivare|培う|기르다
ja|verb|entrust|委託|confiar|confier|affidare|委ねる|맡기다
ja|verb|persist|貫徹|perseverar|persévérer|perseverare|貫く|관철하다
ja|verb|accomplish|完成|lograr|accomplir|compiere|遂げる|이루다
ja|verb|waver|動搖|tambalearse|vaciller|vacillare|揺らぐ|흔들리다
ja|verb|overlook|錯過|pasar por alto|laisser passer|lasciarsi sfuggire|見逃す|놓치다
ja|verb|neglect|怠慢|descuidar|négliger|trascurare|怠る|게을리하다
ja|verb|overturn|推翻|revocar|renverser|ribaltare|覆す|뒤엎다
ja|noun|longing|憧憬|anhelo|aspiration|aspirazione|憧れ|동경
ja|noun|pride|自豪|orgullo|fierté|orgoglio|誇り|자부심
ja|noun|bond|羈絆|vínculo|lien|legame|絆|유대
ja|noun|lingering attachment|留戀|apego|regret persistant|rimpianto|未練|미련
ja|noun|vestige;trace|面容;影子|rastro|trace|traccia|面影|옛 모습
ja|noun|break|喘口氣|respiro|pause|pausa|息抜き|휴식
ja|noun|response;feedback|手感;成效|respuesta|retour|riscontro|手応え|반응
ja|noun|balance|平衡|equilibrio|équilibre|equilibrio|兼ね合い|균형
ja|noun|real pleasure|妙趣|el encanto|le vrai plaisir|il bello|醍醐味|묘미
ja|noun|true feelings|真心話|lo que uno piensa de verdad|fond de sa pensée|vero pensiero|本音|속마음
ja|noun|public stance|場面話|postura oficial|façade|posizione ufficiale|建前|겉치레
ja|noun|consideration|關懷|atención|égard|riguardo|配慮|배려
ja|noun|awareness|自覺|conciencia|conscience|consapevolezza|自覚|자각
ja|noun|groping;search|摸索|búsqueda|tâtonnement|ricerca|模索|모색
ja|noun|following precedent|沿襲|continuidad|reprise|continuità|踏襲|답습
ja|phrase|defer to|甘拜下風|reconocer la valía|s'incliner devant|riconoscere il valore|一目置く|한 수 접어 주다
ja|phrase|make sense|想通了|cuadrar|tomber sous le sens|tornare|腑に落ちる|납득이 가다
ja|phrase|feel ashamed|抬不起頭|sentirse avergonzado|se sentir honteux|sentirsi a disagio|肩身が狭い|면목이 없다
ja|phrase|let bygones be bygones|既往不咎|pelillos a la mar|passer l'éponge|acqua passata|水に流す|없던 일로 하다
ja|phrase|once-in-a-lifetime encounter|一生一次的相遇|encuentro irrepetible|rencontre unique|incontro irripetibile|一期一会|일생에 한 번뿐인 만남
ja|phrase|killing two birds with one stone|一舉兩得|matar dos pájaros de un tiro|faire d'une pierre deux coups|prendere due piccioni con una fava|一石二鳥|일석이조
ja|phrase|each their own|人各有所好|cada cabeza es un mundo|chacun ses goûts|tante teste, tante idee|十人十色|각인각색
ja|phrase|fall seven times, stand up eight|百折不撓|caer y levantarse|tomber sept fois, se relever huit|cadere e rialzarsi|七転八起|칠전팔기
ja|phrase|unspoken understanding|心照不宣|entenderse sin palabras|se comprendre à demi-mot|intendersi al volo|以心伝心|이심전심
ja|phrase|learning from the past|溫故知新|aprender del pasado|tirer leçon du passé|imparare dal passato|温故知新|온고지신
ja|phrase|trial and error|反覆嘗試|ensayo y error|tâtonnements|tentativi ed errori|試行錯誤|시행착오
ja|phrase|you reap what you sow|自作自受|quien siembra vientos recoge tempestades|on récolte ce qu'on sème|chi la fa l'aspetti|自業自得|자업자득
ja|phrase|with all one's might|拚命|con todas sus fuerzas|de toutes ses forces|con tutte le forze|一生懸命|열심히
ja|phrase|with one voice|異口同聲|al unísono|d'une seule voix|all'unisono|異口同音|이구동성
ja|phrase|half in doubt|將信將疑|entre la duda y la fe|sceptique|dubbioso|半信半疑|반신반의
ja|phrase|running around in confusion|手忙腳亂|ir de acá para allá|courir dans tous les sens|andare avanti e indietro|右往左往|우왕좌왕
ja|phrase|introduction, development, twist, conclusion|起承轉合|planteamiento, nudo y desenlace|exposition, développement, retournement, conclusion|introduzione, sviluppo, svolta, conclusione|起承転結|기승전결
ja|phrase|late bloomer|大器晚成|el genio tarda en florecer|talent tardif|talento tardivo|大器晩成|대기만성
ja|phrase|pros and cons|各有利弊|sus pros y sus contras|le pour et le contre|pro e contro|一長一短|일장일단
ja|phrase|outrageous|豈有此理|inaudito|inqualifiable|inaudito|言語道断|언어도단
ja|phrase|carelessness is the worst enemy|大意失荊州|no hay que confiarse|méfiance est mère de sûreté|non abbassare la guardia|油断大敵|방심은 금물
ja|phrase|great hardship|千辛萬苦|pasarlas canutas|avoir un mal de chien|sudare sette camicie|四苦八苦|천신만고
ja|phrase|completely at a loss|如墜五里霧中|estar perdido|être dans le brouillard|brancolare nel buio|五里霧中|오리무중
ja|phrase|flexibly|隨機應變|adaptarse sobre la marcha|s'adapter|adattarsi|臨機応変|임기응변
ja|phrase|indecisive|優柔寡斷|indeciso|indécis|indeciso|優柔不断|우유부단
ja|phrase|in a desperate situation|走投無路|entre la espada y la pared|au pied du mur|con le spalle al muro|絶体絶命|절체절명
ja|phrase|a close shave|千鈞一髮|por los pelos|de justesse|per un pelo|危機一髪|위기일발
ja|phrase|the whole story|來龍去脈|de cabo a rabo|de A à Z|dall'inizio alla fine|一部始終|자초지종
ja|phrase|putting the cart before the horse|本末倒置|poner el carro delante de los bueyes|mettre la charrue avant les bœufs|mettere il carro davanti ai buoi|本末転倒|본말전도
ja|phrase|dirt cheap|一文不值|a precio de saldo|pour une bouchée de pain|per pochi spiccioli|二束三文|헐값
ja|phrase|straight to the point|開門見山|sin rodeos|sans détour|senza giri di parole|単刀直入|단도직입
ja|phrase|completely absorbed|忘我|absorto|à corps perdu|completamente assorto|無我夢中|무아지경
ja|phrase|innocent and naive|天真爛漫|inocente|candide|ingenuo|天真爛漫|천진난만
ja|phrase|infinite variety|千差萬別|muy variado|infiniment varié|vario all'infinito|千差万別|천차만별
ja|phrase|selection|取捨|selección|tri|selezione|取捨選択|취사선택
ja|phrase|well prepared|準備周全|previsor|paré à toute éventualité|previdente|用意周到|용의주도
ja|phrase|hitting it off|意氣相投|congeniar|s'entendre à merveille|andare d'accordo|意気投合|의기투합
ja|phrase|freely, in all directions|縱橫無阻|a sus anchas|en tous sens|in lungo e in largo|縦横無尽|종횡무진
ja|phrase|making a mountain out of a molehill|小題大作|hacer una montaña de un grano de arena|faire tout un fromage|fare di una mosca un elefante|針小棒大|침소봉대
ja|phrase|in one ear and out the other|耳邊風|oídos sordos|faire la sourde oreille|da un orecchio all'altro|馬耳東風|마이동풍
ja|phrase|blindly following others|隨聲附和|dejarse llevar|suivre le mouvement|seguire la corrente|付和雷同|부화뇌동
ja|phrase|a quiet country life|晴耕雨讀|vida retirada|vie paisible à la campagne|vita ritirata|晴耕雨読|청경우독
ja|phrase|acting without regard for others|旁若無人|a sus anchas, sin respeto|sans gêne|senza ritegno|傍若無人|방약무인
ja|phrase|a damp squib|虎頭蛇尾|mucho ruido y pocas nueces|finir en queue de poisson|finire in una bolla di sapone|竜頭蛇尾|용두사미
ja|phrase|brazen|厚顏無恥|sinvergüenza|sans vergogne|sfacciato|厚顔無恥|후안무치
ja|phrase|a desperate struggle|艱苦奮鬥|lucha encarnizada|lutte acharnée|lotta disperata|悪戦苦闘|악전고투
ja|phrase|plain sailing|一帆風順|viento en popa|sur des roulettes|a gonfie vele|順風満帆|순풍에 돛 단 듯
ja|phrase|swift, calm, fierce, unshakable|風林火山|estrategia del viento y la montaña|vif comme le vent, ferme comme le roc|rapido come il vento, saldo come la roccia|風林火山|풍림화산
ja|phrase|actions, not words|說到不如做到|obras son amores|agir plutôt que parler|fatti, non parole|不言実行|불언실행
ja|phrase|walking the talk|言出必行|cumplir lo dicho|joindre le geste à la parole|mantenere la parola|有言実行|유언실행
ja|phrase|mutual improvement|切磋琢磨|pulirse mutuamente|émulation mutuelle|crescere insieme|切磋琢磨|절차탁마
ja|phrase|swinging between hope and fear|一喜一憂|entre la alegría y la angustia|entre joie et inquiétude|tra gioia e ansia|一喜一憂|일희일비
ja|phrase|practising what you preach|言行一致|predicar con el ejemplo|être cohérent|coerenza tra parole e azioni|言行一致|언행일치
ja|phrase|rounding up all at once|一網打盡|de una redada|d'un seul coup de filet|in una sola retata|一網打尽|일망타진
ja|phrase|a sudden turn|急轉直下|un giro repentino|un brusque dénouement|una svolta improvvisa|急転直下|급전직하
ja|phrase|false advertising|掛羊頭賣狗肉|gato por liebre|tromperie sur la marchandise|vendere fumo|羊頭狗肉|양두구육
ja|phrase|all things in creation|森羅萬象|todo lo creado|toute la création|tutto il creato|森羅万象|삼라만상
ja|phrase|the beauties of nature|花鳥風月|las bellezas naturales|les beautés de la nature|le bellezze naturali|花鳥風月|화조풍월
ja|phrase|the whole range of emotions|喜怒哀樂|las emociones|toute la palette des émotions|tutte le emozioni|喜怒哀楽|희로애락
ja|phrase|what goes around comes around|因果報應|quien la hace la paga|tel est pris qui croyait prendre|chi semina vento raccoglie tempesta|因果応報|인과응보
ja|phrase|much the same|大同小異|más o menos lo mismo|à peu près pareil|più o meno lo stesso|大同小異|대동소이
ja|phrase|of good conduct|品行端正|de conducta ejemplar|d'une conduite exemplaire|di condotta esemplare|品行方正|품행방정
ja|phrase|rushing around|東奔西走|ir de aquí para allá|courir partout|correre di qua e di là|東奔西走|동분서주
ja|phrase|unprecedented|前所未聞|inaudito|inouï|senza precedenti|前代未聞|전대미문
ko|noun|trip|旅行|viaje|voyage|viaggio|旅行|여행
ko|noun|experience|經驗|experiencia|expérience|esperienza|経験|경험
ko|noun|habit|習慣|hábito|habitude|abitudine|習慣|습관
ko|noun|promise|約定|promesa|promesse|promessa|約束|약속
ko|noun|preparation|準備|preparación|préparation|preparazione|準備|준비
ko|noun|weather|天氣|tiempo|temps|tempo|天気|날씨
ko|noun|hobby|嗜好|afición|passe-temps|passatempo|趣味|취미
ko|noun|opinion|意見|opinión|avis|opinione|意見|의견
ko|noun|explanation|說明|explicación|explication|spiegazione|説明|설명
ko|noun|contact|聯絡|contacto|contact|contatto|連絡|연락
ko|noun|plan|計畫|plan|projet|piano|計画|계획
ko|noun|worry|擔心|preocupación|inquiétude|preoccupazione|心配|걱정
ko|noun|mistake|失誤|error|erreur|errore|失敗|실수
ko|noun|effort|努力|esfuerzo|effort|impegno|努力|노력
ko|noun|success|成功|éxito|réussite|successo|成功|성공
ko|noun|nature|大自然|naturaleza|nature|natura|自然|자연
ko|noun|season|季節|estación|saison|stagione|季節|계절
ko|noun|map|地圖|mapa|carte|mappa|地図|지도
ko|noun|cooking|料理|cocina|cuisine|cucina|料理|요리
ko|noun|scenery|景色|paisaje|paysage|paesaggio|景色|경치
ko|noun|neighbour|鄰居|vecino|voisin|vicino|隣人|이웃
ko|noun|recently|最近|últimamente|récemment|ultimamente|最近|최근
ko|noun|future|未來|futuro|avenir|futuro|未来|미래
ko|noun|mood|心情|ánimo|humeur|umore|気分|기분
ko|noun|memory|回憶|recuerdo|souvenir|ricordo|思い出|추억
ko|noun|festival|慶典|festival|festival|festa|祭り|축제
ko|noun|gift|禮物|regalo|cadeau|regalo|プレゼント|선물
ko|noun|underground|地鐵|metro|métro|metropolitana|地下鉄|지하철
ko|noun|weekend|週末|fin de semana|week-end|fine settimana|週末|주말
ko|noun|hometown|故鄉|tierra natal|ville natale|paese natale|故郷|고향
ko|adjective|kind|親切|amable|gentil|gentile|親切だ|친절하다
ko|adjective|simple|簡單|sencillo|simple|semplice|簡単だ|간단하다
ko|adjective|precious|珍貴的|valioso|précieux|prezioso|大切だ|소중하다
ko|adjective|convenient|方便|práctico|pratique|comodo|便利だ|편리하다
ko|adjective|a pity|可惜|una lástima|dommage|peccato|残念だ|아쉽다
ko|adjective|fun|快樂的|divertido|amusant|divertente|楽しい|즐겁다
ko|adjective|lonely|寂寞的|solo|seul|solo|寂しい|외롭다
ko|adjective|embarrassed|不好意思|avergonzado|gêné|imbarazzato|恥ずかしい|부끄럽다
ko|adjective|miss|想念|añorar|manquer|mancare|恋しい|그립다
ko|adjective|dangerous|危險的|peligroso|dangereux|pericoloso|危ない|위험하다
ko|adjective|busy|忙碌的|ocupado|occupé|occupato|忙しい|바쁘다
ko|adjective|warm|溫暖的|templado|doux|tiepido|暖かい|따뜻하다
ko|verb|collect|收集|reunir|rassembler|raccogliere|集める|모으다
ko|verb|choose|挑選|elegir|choisir|scegliere|選ぶ|고르다
ko|verb|compare|比較|comparar|comparer|confrontare|比べる|비교하다
ko|verb|continue|繼續|continuar|continuer|continuare|続ける|계속하다
ko|verb|help|幫忙|ayudar|aider|aiutare|手伝う|돕다
ko|verb|wander|迷路|vagar|errer|vagare|迷う|헤매다
ko|adjective|familiar|熟悉的|habituado|familier|abituato|慣れている|익숙하다
ko|verb|remember|記得|recordar|se souvenir|ricordare|覚える|기억하다
ko|verb|pass on|傳達|transmitir|transmettre|trasmettere|伝える|전하다
ko|verb|borrow|借|pedir prestado|emprunter|prendere in prestito|借りる|빌리다
ko|verb|ask a favour|拜託|pedir un favor|demander un service|chiedere un favore|頼む|부탁하다
ko|verb|invite|邀請|invitar|inviter|invitare|招待する|초대하다
ko|verb|move house|搬家|mudarse|déménager|traslocare|引っ越す|이사하다
ko|verb|leave|離開|marcharse|partir|partire|出発する|떠나다
ko|verb|arrive|到達|llegar|arriver|arrivare|着く|도착하다
ko|verb|forget|忘記|olvidar|oublier|dimenticare|忘れる|잊어버리다
ko|other|sometimes|偶爾|a veces|parfois|a volte|時々|가끔
ko|other|finally|終於|por fin|enfin|finalmente|とうとう|드디어
ko|noun|responsibility|責任|responsabilidad|responsabilité|responsabilità|責任|책임
ko|noun|efficiency|效率|eficiencia|efficacité|efficienza|効率|효율
ko|noun|contradiction|矛盾|contradicción|contradiction|contraddizione|矛盾|모순
ko|noun|environment|環境|medio ambiente|environnement|ambiente|環境|환경
ko|noun|influence|影響|influencia|influence|influenza|影響|영향
ko|noun|value|價值|valor|valeur|valore|価値|가치
ko|noun|judgement|判斷|juicio|jugement|giudizio|判断|판단
ko|noun|challenge|挑戰|desafío|défi|sfida|挑戦|도전
ko|noun|goal|目標|meta|objectif|obiettivo|目標|목표
ko|noun|condition|條件|condición|condition|condizione|条件|조건
ko|noun|situation|情況|situación|situation|situazione|状況|상황
ko|noun|cause|原因|causa|cause|causa|原因|원인
ko|noun|result|結果|resultado|résultat|risultato|結果|결과
ko|noun|impression|印象|impresión|impression|impressione|印象|인상
ko|noun|imagination|想像|imaginación|imagination|immaginazione|想像|상상
ko|noun|gratitude|感謝|gratitud|gratitude|gratitudine|感謝|감사
ko|noun|trust|信賴|confianza|confiance|fiducia|信頼|신뢰
ko|noun|nervousness|緊張|nervios|trac|tensione|緊張|긴장
ko|noun|criticism|批評|crítica|critique|critica|批判|비판
ko|noun|debate|討論|debate|débat|dibattito|討論|토론
ko|noun|negotiation|協商|negociación|négociation|trattativa|交渉|협상
ko|noun|proposal|提議|propuesta|proposition|proposta|提案|제안
ko|noun|change|變化|cambio|changement|cambiamento|変化|변화
ko|noun|development|發展|desarrollo|développement|sviluppo|発展|발전
ko|noun|solution|解決|solución|solution|soluzione|解決|해결
ko|noun|understanding|理解|comprensión|compréhension|comprensione|理解|이해
ko|noun|attitude|態度|actitud|attitude|atteggiamento|態度|태도
ko|noun|common sense|常識|sentido común|bon sens|buon senso|常識|상식
ko|noun|tradition|傳統|tradición|tradition|tradizione|伝統|전통
ko|noun|conflict|矛盾衝突|conflicto|conflit|conflitto|葛藤|갈등
ko|adjective|vague|模糊的|ambiguo|ambigu|ambiguo|曖昧だ|애매하다
ko|adjective|complicated|複雜的|complicado|compliqué|complicato|複雑だ|복잡하다
ko|adjective|honest|誠實的|honesto|honnête|onesto|正直だ|정직하다
ko|adjective|valuable|貴重的|valioso|précieux|prezioso|貴重だ|귀중하다
ko|adjective|serious|嚴重的|grave|grave|grave|深刻だ|심각하다
ko|adjective|abundant|豐富的|abundante|abondant|abbondante|豊富だ|풍부하다
ko|adjective|fresh|新鮮的|fresco|frais|fresco|新鮮だ|신선하다
ko|noun|proactive|積極的|activo|actif|attivo|積極的|적극적
ko|noun|concrete|具體的|concreto|concret|concreto|具体的|구체적
ko|verb|give up|放棄|rendirse|renoncer|rinunciare|諦める|포기하다
ko|verb|encourage|鼓勵|animar|encourager|incoraggiare|励ます|격려하다
ko|verb|give way|讓|ceder|céder|cedere|譲る|양보하다
ko|verb|check|確認|comprobar|vérifier|verificare|確かめる|확인하다
ko|verb|raise|培育|criar|élever|crescere|育てる|키우다
ko|verb|admit|承認|reconocer|reconnaître|riconoscere|認める|인정하다
ko|verb|avoid|避開|evitar|éviter|evitare|避ける|피하다
ko|verb|prepare for|防備|prevenir|se préparer|premunirsi|備える|대비하다
ko|verb|agonise|煩惱|preocuparse|se tracasser|tormentarsi|悩む|고민하다
ko|verb|be surprised|驚訝|sorprenderse|être surpris|stupirsi|驚く|놀라다
ko|noun|illusion;mistake|錯覺|confusión|méprise|equivoco|勘違い|착각
ko|noun|excuse|藉口|excusa|excuse|scusa|言い訳|변명
ko|noun|counselling|諮詢|consulta|conseil|consulenza|相談|상담
ko|noun|consideration|體貼|consideración|attention|premura|配慮|배려
ko|noun|prejudice|偏見|prejuicio|préjugé|pregiudizio|偏見|편견
ko|noun|confidence|自信|confianza en uno mismo|confiance en soi|fiducia in sé|自信|자신감
ko|noun|atmosphere|氣氛|ambiente|ambiance|atmosfera|雰囲気|분위기
ko|noun|opportunity|機會|oportunidad|occasion|occasione|機会|기회
ko|noun|competition|競爭|competencia|concurrence|competizione|競争|경쟁
ko|noun|acquisition|學習掌握|adquisición|acquisition|acquisizione|習得|습득
ko|noun|manners|禮節|modales|politesse|buone maniere|礼儀|예절
ko|noun|compromise|妥協|acuerdo|compromis|compromesso|妥協|타협
ko|noun|contribution|貢獻|contribución|contribution|contributo|貢献|공헌
ko|noun|grasp|掌握|comprensión|maîtrise|padronanza|把握|파악
ko|noun|tendency|傾向|tendencia|tendance|tendenza|傾向|경향
ko|noun|background|背景|trasfondo|contexte|sfondo|背景|배경
ko|noun|grounds|根據|fundamento|fondement|fondamento|根拠|근거
ko|noun|concept|概念|concepto|concept|concetto|概念|개념
ko|noun|premise|前提|premisa|prémisse|premessa|前提|전제
ko|noun|insight|洞察|perspicacia|perspicacité|intuizione|洞察|통찰
ko|noun|view|見解|parecer|point de vue|parere|見解|견해
ko|noun|sign|徵兆|indicio|signe avant-coureur|segnale|兆し|조짐
ko|noun|turning point|契機|detonante|déclic|occasione|きっかけ|계기
ko|noun|threat|威脅|amenaza|menace|minaccia|脅威|위협
ko|noun|sacrifice|犧牲|sacrificio|sacrifice|sacrificio|犠牲|희생
ko|adjective|modest|謙虛的|humilde|humble|umile|謙虚だ|겸손하다
ko|adjective|tolerant|寬容的|tolerante|tolérant|tollerante|寛大だ|관대하다
ko|adjective|careful|慎重的|prudente|prudent|prudente|慎重だ|신중하다
ko|adjective|stubborn|頑固的|terco|têtu|testardo|頑固だ|완고하다
ko|adjective|delicate|細膩的|delicado|délicat|delicato|繊細だ|섬세하다
ko|adjective|ingenious|巧妙的|ingenioso|habile|abile|巧妙だ|교묘하다
ko|adjective|distinct|鮮明的|nítido|net|netto|はっきりしている|뚜렷하다
ko|adjective|frustrating|鬱悶的|agobiante|frustrant|frustrante|もどかしい|답답하다
ko|adjective|hurt;let down|失落的|dolido|déçu|deluso|寂しい|서운하다
ko|verb|urge|敦促|instar|exhorter|sollecitare|促す|촉구하다
ko|verb|block|阻擋|impedir|barrer|sbarrare|阻む|가로막다
ko|verb|entrust|委託|confiar|confier|affidare|委ねる|맡기다
ko|verb|carry through|貫徹|llevar a cabo|faire aboutir|portare a termine|貫く|관철하다
ko|verb|waver|動搖|tambalearse|vaciller|vacillare|揺らぐ|흔들리다
ko|verb|miss|錯過|perder|rater|perdere|逃す|놓치다
ko|verb|neglect|怠慢|descuidar|négliger|trascurare|怠る|게을리하다
ko|verb|overturn|推翻|revocar|renverser|ribaltare|覆す|뒤엎다
ko|noun|longing|憧憬|anhelo|aspiration|aspirazione|憧れ|동경
ko|noun|pride|自豪感|orgullo|fierté|orgoglio|誇り|자부심
ko|noun|bond|紐帶|vínculo|lien|legame|絆|유대
ko|noun|lingering attachment|留戀|apego|regret persistant|rimpianto|未練|미련
ko|noun|leeway;ease|餘裕|holgura|marge|margine|余裕|여유
ko|noun|reaction|反應|reacción|réaction|reazione|反応|반응
ko|noun|balance|平衡|equilibrio|équilibre|equilibrio|均衡|균형
ko|noun|real charm|妙趣|el encanto|le charme|il bello|醍醐味|묘미
ko|noun|true feelings|真心話|lo que uno siente de verdad|fond de sa pensée|vero pensiero|本音|속마음
ko|noun|awareness|自覺|conciencia|conscience|consapevolezza|自覚|자각
ko|noun|search|摸索|búsqueda|recherche|ricerca|模索|모색
ko|noun|obsession|執著|obsesión|obsession|ossessione|執着|집착
ko|noun|reflection|反省|reflexión|introspection|riflessione|内省|성찰
ko|adjective|mixed feelings|心情複雜|con sentimientos encontrados|partagé|turbato|複雑な心境だ|착잡하다
ko|adjective|vague|茫然的|vago|vague|vago|漠然としている|막연하다
ko|adjective|bothersome|麻煩的|engorroso|fastidieux|seccante|面倒だ|번거롭다
ko|adjective|skilled|熟練的|diestro|expérimenté|esperto|熟練している|능숙하다
ko|adjective|keen;pressing|迫切的|apremiante|pressant|impellente|切実だ|절실하다
ko|verb|contribute|貢獻|contribuir|contribuer|contribuire|寄与する|이바지하다
ko|verb|combine|統合|aunar|réunir|riunire|まとめる|아우르다
ko|verb|reflect on|回味|rememorar|ressasser|rimuginare|噛みしめる|되새기다
ko|verb|press|逼迫|apremiar|presser|incalzare|問い詰める|다그치다
ko|verb|boost|激勵|levantar el ánimo|stimuler|rincuorare|奮い立たせる|북돋우다
ko|verb|blend in|融合|armonizar|s'harmoniser|armonizzarsi|調和する|어우러지다
ko|verb|repent|悔悟|arrepentirse|se repentir|pentirsi|悔いる|뉘우치다
ko|verb|care about|理會|hacer caso|se soucier|curarsi|気にかける|아랑곳하다
ko|noun|desperate effort|拚盡全力|esfuerzo supremo|effort désespéré|sforzo disperato|必死の力|안간힘
ko|noun|tact;social sense|眼色|tacto|flair|intuito|気配り|눈치
ko|noun|sigh|嘆氣|suspiro|soupir|sospiro|ため息|한숨
ko|phrase|killing two birds with one stone|一舉兩得|matar dos pájaros de un tiro|faire d'une pierre deux coups|prendere due piccioni con una fava|一石二鳥|일석이조
ko|phrase|unspoken understanding|心照不宣|entenderse sin palabras|se comprendre à demi-mot|intendersi al volo|以心伝心|이심전심
ko|phrase|learning from the past|溫故知新|aprender del pasado|tirer leçon du passé|imparare dal passato|温故知新|온고지신
ko|phrase|trial and error|反覆嘗試|ensayo y error|tâtonnements|tentativi ed errori|試行錯誤|시행착오
ko|phrase|you reap what you sow|自作自受|quien siembra vientos recoge tempestades|on récolte ce qu'on sème|chi la fa l'aspetti|自業自得|자업자득
ko|phrase|with one voice|異口同聲|al unísono|d'une seule voix|all'unisono|異口同音|이구동성
ko|phrase|half in doubt|將信將疑|entre la duda y la fe|sceptique|dubbioso|半信半疑|반신반의
ko|phrase|running around in confusion|手忙腳亂|ir de acá para allá|courir dans tous les sens|andare avanti e indietro|右往左往|우왕좌왕
ko|phrase|late bloomer|大器晚成|el genio tarda en florecer|talent tardif|talento tardivo|大器晩成|대기만성
ko|phrase|pros and cons|各有利弊|sus pros y sus contras|le pour et le contre|pro e contro|一長一短|일장일단
ko|phrase|completely at a loss|如墜五里霧中|estar perdido|être dans le brouillard|brancolare nel buio|五里霧中|오리무중
ko|phrase|thinking on one's feet|隨機應變|adaptarse sobre la marcha|s'adapter|adattarsi|臨機応変|임기응변
ko|phrase|indecisive|優柔寡斷|indeciso|indécis|indeciso|優柔不断|우유부단
ko|phrase|in a desperate situation|走投無路|entre la espada y la pared|au pied du mur|con le spalle al muro|絶体絶命|절체절명
ko|phrase|a close shave|千鈞一髮|por los pelos|de justesse|per un pelo|危機一髪|위기일발
ko|phrase|the whole story|來龍去脈|de cabo a rabo|de A à Z|dall'inizio alla fine|一部始終|자초지종
ko|phrase|innocent and naive|天真爛漫|inocente|candide|ingenuo|天真爛漫|천진난만
ko|phrase|infinite variety|千差萬別|muy variado|infiniment varié|vario all'infinito|千差万別|천차만별
ko|phrase|hitting it off|意氣相投|congeniar|s'entendre à merveille|andare d'accordo|意気投合|의기투합
ko|phrase|making a mountain out of a molehill|小題大作|hacer una montaña de un grano de arena|faire tout un fromage|fare di una mosca un elefante|針小棒大|침소봉대
ko|phrase|in one ear and out the other|耳邊風|oídos sordos|faire la sourde oreille|da un orecchio all'altro|馬耳東風|마이동풍
ko|phrase|blindly following others|隨聲附和|dejarse llevar|suivre le mouvement|seguire la corrente|付和雷同|부화뇌동
ko|phrase|a damp squib|虎頭蛇尾|mucho ruido y pocas nueces|finir en queue de poisson|finire in una bolla di sapone|竜頭蛇尾|용두사미
ko|phrase|brazen|厚顏無恥|sinvergüenza|sans vergogne|sfacciato|厚顔無恥|후안무치
ko|phrase|a desperate struggle|艱苦奮鬥|lucha encarnizada|lutte acharnée|lotta disperata|悪戦苦闘|악전고투
ko|phrase|swinging between hope and fear|一喜一憂|entre la alegría y la angustia|entre joie et inquiétude|tra gioia e ansia|一喜一憂|일희일비
ko|phrase|practising what you preach|言行一致|predicar con el ejemplo|être cohérent|coerenza tra parole e azioni|言行一致|언행일치
ko|phrase|the whole range of emotions|喜怒哀樂|las emociones|toute la palette des émotions|tutte le emozioni|喜怒哀楽|희로애락
ko|phrase|what goes around comes around|因果報應|quien la hace la paga|tel est pris qui croyait prendre|chi semina vento raccoglie tempesta|因果応報|인과응보
ko|phrase|much the same|大同小異|más o menos lo mismo|à peu près pareil|più o meno lo stesso|大同小異|대동소이
ko|phrase|rushing around|東奔西走|ir de aquí para allá|courir partout|correre di qua e di là|東奔西走|동분서주
ko|phrase|unprecedented|前所未聞|inaudito|inouï|senza precedenti|前代未聞|전대미문
ko|phrase|fall seven times, stand up eight|百折不撓|caer y levantarse|tomber sept fois, se relever huit|cadere e rialzarsi|七転八起|칠전팔기
ko|phrase|untold hardships|千辛萬苦|mil penalidades|mille épreuves|mille peripezie|千辛万苦|천신만고
ko|phrase|all sorts|各式各樣|de todo tipo|de toutes sortes|di ogni genere|色とりどり|각양각색
ko|phrase|no pain, no gain|苦盡甘來|tras la tormenta viene la calma|après la pluie, le beau temps|dopo la pioggia viene il sereno|苦あれば楽あり|고진감래
ko|phrase|better safe than sorry|有備無患|hombre prevenido vale por dos|mieux vaut prévenir que guérir|prevenire è meglio che curare|備えあれば憂いなし|유비무환
ko|phrase|the icing on the cake|錦上添花|la guinda del pastel|la cerise sur le gâteau|la ciliegina sulla torta|鬼に金棒|금상첨화
ko|phrase|adding insult to injury|雪上加霜|llover sobre mojado|un malheur n'arrive jamais seul|piove sul bagnato|泣きっ面に蜂|설상가상
ko|phrase|through thick and thin|同甘共苦|a las duras y a las maduras|partager joies et peines|nella buona e nella cattiva sorte|苦楽を共にする|동고동락
ko|phrase|the apple of one's eye|視如珍寶|como oro en paño|comme la prunelle de ses yeux|come la pupilla dei propri occhi|掌中の珠|애지중지
ko|phrase|ups and downs|波折|altibajos|péripéties|alti e bassi|紆余曲折|우여곡절
ko|phrase|eagerly awaiting|翹首以待|esperar con ansia|attendre impatiemment|attendere con ansia|首を長くして待つ|학수고대
ko|phrase|the more the better|多多益善|cuanto más, mejor|plus on est de fous, plus on rit|più siamo, meglio è|多々益々弁ず|다다익선
ko|phrase|sweet talk|甜言蜜語|palabras melosas|belles paroles|parole melliflue|口車|감언이설
ko|phrase|eternal gratitude|結草銜環|gratitud eterna|reconnaissance éternelle|gratitudine eterna|恩返し|결초보은
ko|phrase|too much of a good thing|過猶不及|lo poco agrada y lo mucho enfada|l'excès en tout nuit|il troppo stroppia|過ぎたるは猶及ばざるが如し|과유불급
ko|phrase|every cloud has a silver lining|塞翁失馬|no hay mal que por bien no venga|à quelque chose malheur est bon|non tutto il male vien per nuocere|人間万事塞翁が馬|새옹지마
ko|phrase|the onlooker's gain|漁翁得利|a río revuelto, ganancia de pescadores|le troisième larron en profite|tra i due litiganti il terzo gode|漁夫の利|어부지리
ko|phrase|put yourself in their shoes|將心比心|ponerse en el lugar del otro|se mettre à la place de l'autre|mettersi nei panni altrui|相手の立場に立つ|역지사지
ko|phrase|the pupil outshines the master|青出於藍|el alumno supera al maestro|l'élève dépasse le maître|l'allievo supera il maestro|出藍の誉れ|청출어람
ko|phrase|making rapid progress|突飛猛進|progresar a pasos agigantados|progresser à grands pas|fare passi da gigante|日進月歩|일취월장
ko|phrase|a short-lived resolution|三分鐘熱度|propósito de año nuevo|feu de paille|fuoco di paglia|三日坊主|작심삼일
ko|phrase|never heard from again|石沉大海|no volver a saberse de alguien|ne plus donner signe de vie|sparire senza lasciare traccia|梨のつぶて|함흥차사
ko|phrase|lying in wait|虎視眈眈|al acecho|à l'affût|in agguato|虎視眈々|호시탐탐
ko|phrase|introduction, development, twist, conclusion|起承轉合|planteamiento, nudo y desenlace|exposition, développement, retournement, conclusion|introduzione, sviluppo, svolta, conclusione|起承転結|기승전결
ko|phrase|putting the cart before the horse|本末倒置|poner el carro delante de los bueyes|mettre la charrue avant les bœufs|mettere il carro davanti ai buoi|本末転倒|본말전도
ko|phrase|straight to the point|開門見山|sin rodeos|sans détour|senza giri di parole|単刀直入|단도직입
ko|phrase|meticulous|周密細心|previsor|méticuleux|meticoloso|用意周到|용의주도
ko|phrase|all things in creation|森羅萬象|todo lo creado|toute la création|tutto il creato|森羅万象|삼라만상
`;
