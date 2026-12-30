import {
  CHARACTERS_IN_PRACTICE,
  LI_AFTER,
  LI_BEFORE,
  WORDS,
} from "@/lib/chinese/simplifiedWords";

/**
 * Simplified to Traditional character mapping.
 *
 * Derived from the bundled CC-CEDICT index by aligning each simplified
 * headword against its traditional form, so it covers exactly the characters
 * this app can encounter rather than a generic table.
 *
 * Characters that are themselves valid traditional characters are excluded —
 * 163 of them, including 只, 面, 表, 了, 后, 干 and 台. CC-CEDICT does map
 * those to another form in some words (只 to 隻, 面 to 麵, 表 to 錶), but
 * rewriting them unconditionally would corrupt correct traditional text: it
 * would turn 只有一面 into 隻有一麵. Leaving a character that is already
 * valid traditional is the safe failure; changing a correct one is not.
 *
 * The cost was that simplified text using those characters in their other
 * sense — 后 where 後 is meant — passed through unchanged, and spoken
 * Chinese is full of them (怎么, 以后, 这里). The word list and the
 * characters-in-practice list in lib/chinese/simplifiedWords.ts now settle
 * the common ones; anything they miss still passes through unchanged.
 *
 * Held as two aligned strings rather than an object literal: identical
 * information at roughly half the source size, parsed into a Map once on
 * import.
 */
const SIMPLIFIED = "状体综胶儿货机声盘罗鉴裤点桥书线图镜头挡绷劲弹师帐内转弯沟鱼鹬对应识丢为净无贯并来个国将军响样萝两叹侧传复断获钱旧绪险则刹会动劳踪态气话诺呜红锅员闹问团乱场块尘数惊间见泪纵队贬马学说审阴难买阵层风顺带过计载厢顷径变战厅办长纪钥开锁扫挥拨拥击掷揽辙败终时绳经东独进条蚂龙务论枪总脚决谎烟闻处鹤荡亩发鸟诚种窝穷窥窍笔销杀奖双节诗筹箩纸级统丝挂维网尽脑脉脸举讲规贸号电袭倾钟视亲泽觉览遗众鲸触溃驷语关贫跃胆较辈轮辞赞兽连递边针锤卖错门闪耻灵词雾类护颦饮饱坏当骑绝鳞鸣党专齐争镐鲷痒凑热虫阶树荤项鳃鳗着装没戏诸赛顶请盖县晒宝监烂碱屉岛峡坝库汤栏极权幂猫铁温业叠远锦纲缄联兰饭债恋爱测锥贞资乌滨鸦鸥车胜鹀键驾题鲜页单铺趋势汉组织泻报坟乡岗厕扬剑剧楼标华广银环证财乐涨骗瘾睑药确税篮领导紧缴尔苍诉课调谕议贡贼轨农达钩费颌颔颚齿馆滥坠义届属颏厨摆槛礼狱画仪订设诏贱辖锚闸飞驮湾评张产亚圆饶伦驳亏抢备伤仅许冻负昼轩轾实际颠黄饰区别选择摇扰烦匮写协厌欢灭寻誉赐渊够术归纳积辩称挠顾恶悦愠惮怀认叽罢墙扩约敌吗竞减满济补谢强谓轻稳换简结运缕给谈羁胫兴适莱陆馒虚记该详讳谙谋让须赀贰赖虑训辍麦续违逊钺艰锈钢随观弃韪显帮鸭凉涛粮录坛卫禄职厦损纶脱氢现纱莲驱鹰细鸽剂输构质蝾艺残营园邮钹坚压汇执摄纤讯诊码韩枢档欧鹭签缝继责鹟妇莺苏鹧鸪医试轴搁浅锋阳烧访参凤圣创舰帅络从祷编罚宾旷验阔幺还陈谬肠盐宫龟钉怜讨贷晕浆窦猪贴呕哕妈垒涩瘪癣贝馏窜却迟临聪迁狭钛铀锰杂异钠舱贩殴诿译铃缤纷钒浊谱脏绑蕴颜喷冈亘们历鹦鹉纯孙虏奋释额缠与谊挤纽灯驰庄顿沪阁蓝锃丽疯丛寿蜗涣壮币梦祸缘横啧谁赃链狮献雠岁壳绍鸡讫账鸫琼偿扑购阃养亿贵赈叙刚讹邻飨读卧贤侠凭钓诞讽硕鹅俪鸠鲁迈宪庙玛萨酱俩诛雏谟闲兹侣盗懒缩鲴辐户伫卢绣废浓伞洼缓龄优尝钦况爷龛茧缚践偻夺赶贾酿洁绩拢唤鸿仓仑钴芦骂彻蚀壶携笺俣伣谚湿镖猎炼厂练缮习撑冲储廪颉隐频悬毙葱粪赔闭腾傥浇阅偬伪钞伟栖宠瘫误颇滞驶侦缉窃篱伧诵谣颂伛担惨箧羡轧颓佥侨侥偾静陇侬侩俭傤傧俦侪拟傩俨鹫勋谐阋畅饥毕顽荣检润疗秃缆艳辉霁卤娄虾钳奥兑软韵狲兖围殓禀娱忧敛涝衬讧馅栈歼疮颊轿鹃枫笼珑吨愤宽赢轭诈蚁饷铸册厉渎赘纹诬荫蛰砖碛镇钻炉启飕凛凯鳄丧预摊殡辑锯镬蛮筛拣晓骤颗碍镳嘱肤讼桨雳庐犊牵驴帜滚诱删铲苋猬剥铭鹄鹜辫刭锉铅翘缀赵沥讷剐肾剀刘禅锡刽刿鹛鸻娇澜荐篑赏矶晋缪绅纣励饲辄骄馁恳谨勚劢劝惩诫谏匀夹茎饺妆脓斋阀鸲纬鸮鹨匦诀赌轸钧龌龊乔枣赡辕鳌垫骆鹂绿鹊玺绶缅惧笃耸绕鹈鹕厍苇榄谅腻厣芜叁椭谒讥垄渗潜犹婴刍诘贪谍馈缔灾贿拦饼砚蔺铜骊觅唠嚣咛贺恼惯铎帧辽堑哑卺涤庆裆袜颈忾衔缰迩浑啬咏隽吴箫阖闾呐嘘蜡胀吕颐哔嗫钝谴啸噜逻蔼阗诅哒哝啮呛呙恸悯毁瞒啰喽哟呗诃吣荆谜唡啭咙哗驼疱铬唝诟唢啀啯唛谑严馋哓呒啴咝蝉脐嗳哙溅洒吓哜呖亸肃饬嘤冁呓肿锢萧鹑飘谛忆怼赠銮囱囵殇询垦鲱窑鳖这垯轰渔埚杨挣阙垭绋韦桩础辅侄庑韧垩垴舆尧茔垲埘绸坞埙螨渍堕橱垱圹垆坜塆壸寝烩铧枭阑魇闺屿挞鹡鸰捞鲨鹳鹎鲆惭镰鲵鲽鸨鹏谭玑籁蝼蝎赋绒袄诡谲奂奁娲隶姹瓮骛毡蝇嫔凿娆娅姗慑胁骇袅妫媪妪萦妩娴婳媭婵嫱嫒嬷婶娈癫颖篓轲鸾膑诲孪抚谧弥谳骏蚕焕矿碜陕绰赎畴衅羟跖痹厮鸵觑鹪鲈锐尴牍鳍屡峦屦屃驻钾岚巅榉涧岘祯崃岖萤峥嵘岽嵝崭嵚崂峤峣峄峃崄岙岿绌蛊觋巯帼鲫帏帻帱遥厩庼锣绵皱弑弪纠彦绘瘅徕渐颤绞饿斩懑赂骚讶悮恻怆怅闷疟恽惬悫恺霭怄怂悭惫轼愦慭怃怿懔恹忏戆滩戋戗戬锹绢镊铐镯赉搂抛搅诨趸镲馕钵阄缳缢擞蹿挛攒谪骥跷钮聋聩挟躯扪抡掴挜盏阐橥橹捣讪揾掼挚抠抟掺挦锏泼挢掸绥揿挝捡掳闯锒摈拧撷撸摅撵撄搀撺讦饵敳绉诌斓鹩鸺鹠鱾鳢绛涡鹌獭炽矾晖笋闱骡鸬鹚莹旸暂冯鹱晔昙暧昽锟沧绦觐筝胧绂镕陧缨鲍薮桠橼栎栅鸢骜驯镁椤栀枧樱凫鸳鸯榈枨栋梾椁桢杩榅梿桤闩椠椮枞桦桡辆竖檩柽桧槚樯梼槟柠棹栉椟槠栌枥榇栊棂栾莳欤蹒辇烫殁殒殚纾谤毵牦氇汹痉氲钙铝锌烃氩镓铵浒鹁浃蓠秽沦疴砾鱿馍泞藓鳅铢泾蓟烛赣蛎鲤莅鲋涟渌亵诣涞纺炖绮沨灿浈沩浉荥滤浐谦溇绎沤溆颍浔疡滗涠渑浍鲡溁浕觞潍泺滢浏濒泸潇潆潴泷濑潋沣滠灏滦滟烬钎伥鹞鲳饪麸炜茕琐炀罴荧烁颎烨焖焘矫龈绊荦牺飙狯狈狰狞犸猃狝犷猕猡糁珏馐馔陨珐玮瑶玱琏琎瑷珰玙璎瓒瓯饴诧蚝铠荨箪痖痪疭瘗瘆疬疠瘘痨痫疖癞瘿痈绀轫鹲蔹钨镴皑驹鹇粤荚镈绽皲睁睐蚬诠缭铄纭眍阇眬瞩鲮砺硁硖砗钡砀砜礴硙硵硗硚砻脔祦祎祃秆飒赁虽颢穑颡稣贮秾穞阒黩窎窭荪靥笕镞筼筜筚箦箓篯箨簖粝籴粜纟鲣纡纥纨绔纫纰纮锭纴绁纻绐绗缡绚驭绡绠绨绤缎绻绹绾赚绺绫绲缁绯绱缃缂缗缌缑缈缏缇缙缒缣缊缞缜缟缛骋缧缦絷缥缫缯缋缲缱颣缬纩缵罂锾芈鲐跹翚翙鸹锨耧耢聍聂阈蚃铨臜脶镣诽腽腘脍庞胪诩贻鳑鲏舣舻荛荬苎镑荞荠荙芲毂苌荝莴荭荮茏荜苁莼蔂蒌蒋茑蒇莸蒉蕰荟芗蔷谔莶蓣荩苈萚蕲郑虬鳟胨蛱蜕饯鲼蛴铰蛳螀蝈虮蛲蛏虿蟏衮裈袆裢褛裥袯褴襕阎觃觇觍觎觊觏觌觯赅讠讣讱诂诋讵诒骘诐诇诎诜诙诖诔锄诓诳诶诮诰谇訚谄谆诤诹诼谂谀谞谝谥谘谌谖誊谡谫讴谩谮谯谵诪谉詟谗谰谶谠岂豮贳贶贲赊赇赒赓赕赍赗赙赜贽赟赆赑赝赪趱跄蹰躏跸跶踌跻踯跞踬蹑躜辊腭轷轱辘轵轺轶辂辁辀辎辋辏辗辒辌轳辚辔轹逦迳郸郏郓邹韬邬郧邓邺郐邝酂郦酝酦酾酽镏钆钇钌铞钊铆钯钋鼹钐钏钗钍钕钫钘钭钚钤钣钑钬钪铌铈钶铛铍钰钸钿钜铊铉铋铂钷钲鿭钼钽铏铒铪铳铚铣镂铫铦铑铷铱铟铥铕铯锑铤铗铻锓铘锔锇铓锆锂铽镚锞锖锫锩铔锕锱铮锛锬锜锠铼锝锪钔锴锳镀锷铡钖锻锽锸锲锘锶锗锿镅镉镃蓥铩锼镍鿔镎镟镆镠镝铿锵镗镘镛錾镤镪铙铹镦镡镫镢镨锎镄镌镭镮镱镔锧镥镧镵镶镋闫闬闶阆闳闰闵阂闽阊阉阏阍阌阕阘闿阚阓阛闼龋陉鸷颧鬓驿叆叇鲛靓腼鞯巩鞒鞑韨韫顸顼颀颃颁颅颋颙颛颟颞颥飐飑飓飔飏飖飗饣饤饦饨饫餍饳饸饹饽馂饾馀馄馃糇饧馉馇馎饩馊馌馑馓骝驲驽驵骀驸骈骃骎骍骓骒骐骙骞骧驺骟蓦骖骠骢骅骕骦骁骣骉鲠肮髅髇髌髋魉鳔鱽鲀鲂鲄鲅鲉鲇鲊鲒鲕鲖鲔鲑鲪鲩鲻鲯鲭鲞鲲鲰鲶鳀鳊鳈鲗鹣鳇鲾鳆鳒鲥鳏鳎鳐鳁鲢鳓鳘鲦鲹鳛鳙鳕鳝鳜鲟鲎鲙鳣鳡鲿鲚鳠鸤鸩鸱鸸鹋鸼鹆鹐鹓鹍鹒鹙鹗鹖鸧鹘鹢鹝鹥鸶鹔鹴鸴鹯鹾麹黉黪黡黾鼋鼍齑龀龁龅龇龃龉龆厐龚";

const TRADITIONAL = "狀體綜膠兒貨機聲盤羅鑒褲點橋書線圖鏡頭擋繃勁彈師帳內轉彎溝魚鷸對應識丟為淨無貫並來個國將軍響樣蘿兩嘆側傳復斷獲錢舊緒險則剎會動勞蹤態氣話諾嗚紅鍋員鬧問團亂場塊塵數驚間見淚縱隊貶馬學說審陰難買陣層風順帶過計載廂頃徑變戰廳辦長紀鑰開鎖掃揮撥擁擊擲攬轍敗終時繩經東獨進條螞龍務論槍總腳決謊煙聞處鶴蕩畝發鳥誠種窩窮窺竅筆銷殺獎雙節詩籌籮紙級統絲掛維網盡腦脈臉舉講規貿號電襲傾鐘視親澤覺覽遺眾鯨觸潰駟語關貧躍膽較輩輪辭贊獸連遞邊針錘賣錯門閃恥靈詞霧類護顰飲飽壞當騎絕鱗鳴黨專齊爭鎬鯛癢湊熱蟲階樹葷項鰓鰻著裝沒戲諸賽頂請蓋縣曬寶監爛鹼屜島峽壩庫湯欄極權冪貓鐵溫業疊遠錦綱緘聯蘭飯債戀愛測錐貞資烏濱鴉鷗車勝鵐鍵駕題鮮頁單鋪趨勢漢組織瀉報墳鄉崗廁揚劍劇樓標華廣銀環證財樂漲騙癮瞼藥確稅籃領導緊繳爾蒼訴課調諭議貢賊軌農達鉤費頜頷顎齒館濫墜義屆屬頦廚擺檻禮獄畫儀訂設詔賤轄錨閘飛馱灣評張產亞圓饒倫駁虧搶備傷僅許凍負晝軒輊實際顛黃飾區別選擇搖擾煩匱寫協厭歡滅尋譽賜淵夠術歸納積辯稱撓顧惡悅慍憚懷認嘰罷牆擴約敵嗎競減滿濟補謝強謂輕穩換簡結運縷給談羈脛興適萊陸饅虛記該詳諱諳謀讓鬚貲貳賴慮訓輟麥續違遜鉞艱鏽鋼隨觀棄韙顯幫鴨涼濤糧錄壇衛祿職廈損綸脫氫現紗蓮驅鷹細鴿劑輸構質蠑藝殘營園郵鈸堅壓匯執攝纖訊診碼韓樞檔歐鷺簽縫繼責鶲婦鶯蘇鷓鴣醫試軸擱淺鋒陽燒訪參鳳聖創艦帥絡從禱編罰賓曠驗闊么還陳謬腸鹽宮龜釘憐討貸暈漿竇豬貼嘔噦媽壘澀癟癬貝餾竄卻遲臨聰遷狹鈦鈾錳雜異鈉艙販毆諉譯鈴繽紛釩濁譜臟綁蘊顏噴岡亙們歷鸚鵡純孫虜奮釋額纏與誼擠紐燈馳莊頓滬閣藍鋥麗瘋叢壽蝸渙壯幣夢禍緣橫嘖誰贓鏈獅獻讎歲殼紹雞訖賬鶇瓊償撲購閫養億貴賑敘剛訛鄰饗讀臥賢俠憑釣誕諷碩鵝儷鳩魯邁憲廟瑪薩醬倆誅雛謨閒茲侶盜懶縮鯝輻戶佇盧繡廢濃傘窪緩齡優嘗欽況爺龕繭縛踐僂奪趕賈釀潔績攏喚鴻倉崙鈷蘆罵徹蝕壺攜箋俁俔諺濕鏢獵煉廠練繕習撐衝儲廩頡隱頻懸斃蔥糞賠閉騰儻澆閱傯偽鈔偉棲寵癱誤頗滯駛偵緝竊籬傖誦謠頌傴擔慘篋羨軋頹僉僑僥僨靜隴儂儈儉儎儐儔儕擬儺儼鷲勳諧鬩暢飢畢頑榮檢潤療禿纜艷輝霽鹵婁蝦鉗奧兌軟韻猻兗圍殮稟娛憂斂澇襯訌餡棧殲瘡頰轎鵑楓籠瓏噸憤寬贏軛詐蟻餉鑄冊厲瀆贅紋誣蔭蟄磚磧鎮鑽爐啟颼凜凱鱷喪預攤殯輯鋸鑊蠻篩揀曉驟顆礙鑣囑膚訟槳靂廬犢牽驢幟滾誘刪鏟莧蝟剝銘鵠鶩辮剄銼鉛翹綴趙瀝訥剮腎剴劉禪錫劊劌鶥鴴嬌瀾薦簣賞磯晉繆紳紂勵飼輒驕餒懇謹勩勱勸懲誡諫勻夾莖餃妝膿齋閥鴝緯鴞鷚匭訣賭軫鈞齷齪喬棗贍轅鰲墊駱鸝綠鵲璽綬緬懼篤聳繞鵜鶘厙葦欖諒膩厴蕪參橢謁譏壟滲潛猶嬰芻詰貪諜饋締災賄攔餅硯藺銅驪覓嘮囂嚀賀惱慣鐸幀遼塹啞巹滌慶襠襪頸愾銜韁邇渾嗇詠雋吳簫闔閭吶噓蠟脹呂頤嗶囁鈍譴嘯嚕邏藹闐詛噠噥嚙嗆咼慟憫毀瞞囉嘍喲唄訶唚荊謎啢囀嚨嘩駝皰鉻嗊詬嗩嘊嘓嘜謔嚴饞嘵嘸嘽噝蟬臍噯噲濺灑嚇嚌嚦嚲肅飭嚶囅囈腫錮蕭鶉飄諦憶懟贈鑾囪圇殤詢墾鯡窯鱉這墶轟漁堝楊掙闕埡紼韋樁礎輔姪廡韌堊堖輿堯塋塏塒綢塢塤蟎漬墮櫥壋壙壚壢壪壼寢燴鏵梟闌魘閨嶼撻鶺鴒撈鯊鸛鵯鮃慚鐮鯢鰈鴇鵬譚璣籟螻蠍賦絨襖詭譎奐奩媧隸奼甕騖氈蠅嬪鑿嬈婭姍懾脅駭裊媯媼嫗縈嫵嫻嫿嬃嬋嬙嬡嬤嬸孌癲穎簍軻鸞臏誨孿撫謐彌讞駿蠶煥礦磣陝綽贖疇釁羥蹠痺廝鴕覷鷦鱸銳尷牘鰭屢巒屨屭駐鉀嵐巔櫸澗峴禎崍嶇螢崢嶸崬嶁嶄嶔嶗嶠嶢嶧嶨嶮嶴巋絀蠱覡巰幗鯽幃幘幬遙廄廎鑼綿皺弒弳糾彥繪癉徠漸顫絞餓斬懣賂騷訝悞惻愴悵悶瘧惲愜愨愷靄慪慫慳憊軾憒憖憮懌懍懨懺戇灘戔戧戩鍬絹鑷銬鐲賚摟拋攪諢躉鑔饢缽鬮繯縊擻躥攣攢謫驥蹺鈕聾聵挾軀捫掄摑掗盞闡櫫櫓搗訕搵摜摯摳摶摻撏鐧潑撟撣綏撳撾撿擄闖鋃擯擰擷擼攄攆攖攙攛訐餌敱縐謅斕鷯鵂鶹魢鱧絳渦鵪獺熾礬暉筍闈騾鸕鶿瑩暘暫馮鸌曄曇曖曨錕滄絛覲箏朧紱鎔隉纓鮑藪椏櫞櫟柵鳶驁馴鎂欏梔梘櫻鳧鴛鴦櫚棖棟棶槨楨榪榲槤榿閂槧槮樅樺橈輛豎檁檉檜檟檣檮檳檸櫂櫛櫝櫧櫨櫪櫬櫳櫺欒蒔歟蹣輦燙歿殞殫紓謗毿氂氌洶痙氳鈣鋁鋅烴氬鎵銨滸鵓浹蘺穢淪痾礫魷饃濘蘚鰍銖涇薊燭贛蠣鯉蒞鮒漣淥褻詣淶紡燉綺渢燦湞溈溮滎濾滻謙漊繹漚漵潁潯瘍潷潿澠澮鱺濚濜觴濰濼瀅瀏瀕瀘瀟瀠瀦瀧瀨瀲灃灄灝灤灩燼釺倀鷂鯧飪麩煒煢瑣煬羆熒爍熲燁燜燾矯齦絆犖犧飆獪狽猙獰獁獫獮獷獼玀糝玨饈饌隕琺瑋瑤瑲璉璡璦璫璵瓔瓚甌飴詫蠔鎧蕁簞瘂瘓瘲瘞瘮癧癘瘻癆癇癤癩癭癰紺軔鸏蘞鎢鑞皚駒鷳粵莢鎛綻皸睜睞蜆詮繚鑠紜瞘闍矓矚鯪礪硜硤硨鋇碭碸礡磑磠磽礄礱臠禑禕禡稈颯賃雖顥穡顙穌貯穠穭闃黷窵窶蓀靨筧鏃篔簹篳簀籙籛籜籪糲糴糶糹鰹紆紇紈絝紉紕紘錠紝紲紵紿絎縭絢馭綃綆綈綌緞綣綯綰賺綹綾緄緇緋緔緗緙緡緦緱緲緶緹縉縋縑縕縗縝縞縟騁縲縵縶縹繅繒繢繰繾纇纈纊纘罌鍰羋鮐躚翬翽鴰鍁耬耮聹聶閾蠁銓臢腡鐐誹膃膕膾龐臚詡貽鰟鮍艤艫蕘蕒苧鎊蕎薺薘菕轂萇萴萵葒葤蘢蓽蓯蓴虆蔞蔣蔦蕆蕕蕢薀薈薌薔諤薟蕷藎藶蘀蘄鄭虯鱒腖蛺蛻餞鱝蠐鉸螄螿蟈蟣蟯蟶蠆蠨袞褌褘褳褸襉襏襤襴閻覎覘覥覦覬覯覿觶賅訁訃訒詁詆詎詒騭詖詗詘詵詼詿誄鋤誆誑誒誚誥誶誾諂諄諍諏諑諗諛諝諞諡諮諶諼謄謖謭謳謾譖譙譫譸讅讋讒讕讖讜豈豶貰貺賁賒賕賙賡賧賫賵賻賾贄贇贐贔贗赬趲蹌躕躪蹕躂躊躋躑躒躓躡躦輥齶軤軲轆軹軺軼輅輇輈輜輞輳輾轀輬轤轔轡轢邐逕鄲郟鄆鄒韜鄔鄖鄧鄴鄶鄺酇酈醞醱釃釅鎦釓釔釕銱釗鉚鈀釙鼴釤釧釵釷釹鈁鈃鈄鈈鈐鈑鈒鈥鈧鈮鈰鈳鐺鈹鈺鈽鈿鉅鉈鉉鉍鉑鉕鉦鉨鉬鉭鉶鉺鉿銃銍銑鏤銚銛銠銣銥銦銩銪銫銻鋌鋏鋙鋟鋣鋦鋨鋩鋯鋰鋱鏰錁錆錇錈錏錒錙錚錛錟錡錩錸鍀鍃鍆鍇鍈鍍鍔鍘鍚鍛鍠鍤鍥鍩鍶鍺鎄鎇鎘鎡鎣鎩鎪鎳鎶鎿鏇鏌鏐鏑鏗鏘鏜鏝鏞鏨鏷鏹鐃鐒鐓鐔鐙鐝鐠鐦鐨鐫鐳鐶鐿鑌鑕鑥鑭鑱鑲钂閆閈閌閬閎閏閔閡閩閶閹閼閽閿闋闒闓闞闠闤闥齲陘鷙顴鬢驛靉靆鮫靚靦韉鞏鞽韃韍韞頇頊頎頏頒顱頲顒顓顢顳顬颭颮颶颸颺颻飀飠飣飥飩飫饜飿餄餎餑餕餖餘餛餜餱餳餶餷餺餼餿饁饉饊騮馹駑駔駘駙駢駰駸騂騅騍騏騤騫驤騶騸驀驂驃驄驊驌驦驍驏驫鯁骯髏髐髕髖魎鰾魛魨魴魺鮁鮋鮎鮓鮚鮞鮦鮪鮭鮶鯇鯔鯕鯖鯗鯤鯫鯰鯷鯿鰁鰂鶼鰉鰏鰒鰜鰣鰥鰨鰩鰮鰱鰳鰵鰷鰺鰼鱅鱈鱔鱖鱘鱟鱠鱣鱤鱨鱭鱯鳲鴆鴟鴯鶓鵃鵒鵮鵷鵾鶊鶖鶚鶡鶬鶻鷁鷊鷖鷥鷫鸘鷽鸇鹺麴黌黲黶黽黿鼉齏齔齕齙齜齟齬齠龎龔";

const SIMPLIFIED_TO_TRADITIONAL = new Map(
  Array.from(SIMPLIFIED, (character, index) => [
    character,
    TRADITIONAL[index],
  ]),
);

const HAN = /\p{Script=Han}/u;

/*
 * Longest first, so 不准确 is read as one word before 不准 can be; then the 里
 * of a name or a distance, with the character before it (see LI_AFTER).
 */
const WORD_PATTERN = new RegExp(
  [
    ...Object.keys(WORDS).sort((left, right) => right.length - left.length),
    `[${LI_AFTER}]里`,
    `里(?=[${LI_BEFORE}])`,
  ].join("|"),
  "gu",
);

/*
 * 只 as a measure word after a number is 隻 (一只猫 → 一隻貓); as "only" it
 * stays 只 (一只是, 只有). Decided by what follows, which is as far as a
 * character table can see.
 */
const MEASURE_ZHI = /([一二两兩三四五六七八九十几幾每])只(?![是有要能会會好在不限得怕想顾顧管])/gu;

function convertCharacters(text: string): string {
  let converted = "";

  for (const character of text) {
    converted +=
      CHARACTERS_IN_PRACTICE[character] ??
      SIMPLIFIED_TO_TRADITIONAL.get(character) ??
      character;
  }

  return converted;
}

/**
 * Rewrites Simplified Chinese as Traditional, leaving everything else —
 * Latin text, punctuation, Traditional text — untouched.
 *
 * Words first (lib/chinese/simplifiedWords.ts), then characters: the table
 * above, and the handful of characters that are Traditional on paper but
 * Simplified in practice. A word's output is final and is not converted
 * again, which is what keeps 皇后 a queen while 以后 becomes 以後.
 *
 * Browser speech recognition returns simplified Chinese even when asked for
 * zh-TW, which put simplified text into the search box and stopped it
 * matching the user's saved words.
 */
export function toTraditional(text: string): string {
  if (!HAN.test(text)) return text;

  const measured = text.replace(MEASURE_ZHI, "$1隻");
  let converted = "";
  let index = 0;

  for (const match of measured.matchAll(WORD_PATTERN)) {
    converted += convertCharacters(measured.slice(index, match.index));
    converted += WORDS[match[0]] ?? `${convertCharacters(match[0].slice(0, -1))}里`;
    index = match.index + match[0].length;
  }

  converted += convertCharacters(measured.slice(index));

  return converted === text ? text : converted;
}
