export type ZikirSection = 'pagi' | 'petang' | 'harian';

export type DailyCategory =
  | 'tidur_bangun'
  | 'rumah_masjid'
  | 'sholat'
  | 'makan_aktivitas'
  | 'perlindungan';

export interface ZikirItem {
  id: string;
  section: ZikirSection;
  dailyCategory?: DailyCategory;
  title: string;
  arabic: string;
  latin: string;
  translation: string;
  repeatCount: number;
  note?: string;
  source: string;
}

export const DAILY_CATEGORY_LABELS: Record<DailyCategory, string> = {
  tidur_bangun: 'Tidur & Bangun',
  rumah_masjid: 'Rumah, Wudhu & Masjid',
  sholat: 'Adzan & Setelah Sholat',
  makan_aktivitas: 'Makan, Perjalanan & Kerja',
  perlindungan: 'Perlindungan & Kondisi Khusus',
};

export const ZIKIR_24_JAM_DATA: ZikirItem[] = [
  // =========================================================================
  // 1. DZIKIR PAGI HARI (Sesuai Buku Do'a & Dzikir Ringkas dalam 24 Jam)
  // =========================================================================
  {
    id: 'pagi-ayat-kursi',
    section: 'pagi',
    title: 'Ayat Kursi (QS. Al-Baqarah: 255)',
    arabic:
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    latin:
      "Allaahu laa ilaaha illaa huwal hayyul qayyuum, laa ta'khudzuhuu sinatuw wa laa nauum, lahuu maa fis samaawaati wa maa fil ardh, man dzalladzii yasyfa'u 'indahuu illaa bi-idznih, ya'lamu maa baina aidiihim wa maa khalfahum, wa laa yuhiithuuna bisyai-im min 'ilmihii illaa bimaa syaa', wasi'a kursiyyuhus samaawaati wal ardh, wa laa ya-uuduhuu hifzhuhumaa, wa huwal 'aliyyul 'azhiim.",
    translation:
      'Allah, tidak ada tuhan selain Dia. Yang Mahahidup, Yang terus-menerus mengurus (makhluk-Nya), tidak mengantuk dan tidak tidur. Milik-Nya apa yang ada di langit dan apa yang ada di bumi. Tidak ada yang dapat memberi syafaat di sisi-Nya tanpa izin-Nya. Dia mengetahui apa yang di hadapan mereka dan apa yang di belakang mereka, dan mereka tidak mengetahui sesuatu apa pun tentang ilmu-Nya melainkan apa yang Dia kehendaki. Kursi-Nya meliputi langit dan bumi. Dan Dia tidak merasa berat memelihara keduanya, dan Dia Mahatinggi, Mahabesar.',
    repeatCount: 1,
    source: "HR. An-Nasa'i dalam Amal Al-Yaum wa Al-Lailah no. 100",
  },
  {
    id: 'pagi-al-ikhlas',
    section: 'pagi',
    title: 'Surah Al-Ikhlas',
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ',
    latin:
      'Qul huwallaahu ahad. Allaahush shamad. Lam yalid wa lam yuulad. Wa lam yakul lahuu kufuwan ahad.',
    translation:
      'Katakanlah (Muhammad), "Dialah Allah, Yang Maha Esa. Allah tempat meminta segala sesuatu. (Allah) tidak beranak dan tidak pula diperanakkan. Dan tidak ada sesuatu yang setara dengan Dia."',
    repeatCount: 3,
    source: 'HR. Abu Dawud 4/322 & At-Tirmidzi 5/567',
  },
  {
    id: 'pagi-al-falaq',
    section: 'pagi',
    title: 'Surah Al-Falaq',
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ ۝ وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ',
    latin:
      "Qul a'uudzu birabbil falaq. Min syarri maa khalaq. Wa min syarri ghaasiqin idzaa waqab. Wa min syarrin naffaatsaati fil 'uqad. Wa min syarri haasidin idzaa hasad.",
    translation:
      'Katakanlah, "Aku berlindung kepada Tuhan yang menguasai subuh (fajar), dari kejahatan (makhluk yang) Dia ciptakan, dan dari kejahatan malam apabila telah gelap gulita, dan dari kejahatan (perempuan-perempuan) penyihir yang meniup pada buhul-buhul (talinya), dan dari kejahatan orang yang dengki apabila dia dengki."',
    repeatCount: 3,
    source: 'HR. Abu Dawud 4/322 & At-Tirmidzi 5/567',
  },
  {
    id: 'pagi-an-nas',
    section: 'pagi',
    title: 'Surah An-Nas',
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ',
    latin:
      "Qul a'uudzu birabbin naas. Malikin naas. Ilaahin naas. Min syarril waswaasil khannaas. Alladzii yuwaswisu fii shuduurin naas. Minal jinnati wan naas.",
    translation:
      'Katakanlah, "Aku berlindung kepada Tuhannya manusia, Raja manusia, sembahan manusia, dari kejahatan (bisikan) setan yang bersembunyi, yang membisikkan (kejahatan) ke dalam dada manusia, dari (golongan) jin dan manusia."',
    repeatCount: 3,
    source: 'HR. Abu Dawud 4/322 & At-Tirmidzi 5/567',
  },
  {
    id: 'pagi-ashbahnaa',
    section: 'pagi',
    title: 'Dzikir Memasuki Waktu Pagi',
    arabic:
      'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ. رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَٰذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَٰذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ. رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
    latin:
      "Ashbahnaa wa ashbahal mulku lillaah wal hamdulillaah, laa ilaaha illallaahu wahdahuu laa syariika lah, lahul mulku wa lahul hamdu wa huwa 'alaa kulli syai-in qadiir. Rabbi as-aluka khaira maa fii haadzal yaumi wa khaira maa ba'dah, wa a'uudzu bika min syarri maa fii haadzal yaumi wa syarri maa ba'dah. Rabbi a'uudzu bika minal kasali wa suu-il kibar, rabbi a'uudzu bika min 'adzaabin fin naari wa 'adzaabin fil qabr.",
    translation:
      'Kami telah memasuki waktu pagi dan kerajaan hanya milik Allah, segala puji bagi Allah. Tidak ada sesembahan yang berhak disembah kecuali Allah semata, tiada sekutu bagi-Nya. Milik-Nya segala kerajaan dan pujian, dan Dia Mahakuasa atas segala sesuatu. Ya Rabb, aku memohon kepada-Mu kebaikan hari ini dan kebaikan setelahnya, serta berlindung dari keburukan hari ini dan setelahnya. Ya Rabb, aku berlindung dari rasa malas dan buruknya masa tua, serta dari siksa neraka dan siksa kubur.',
    repeatCount: 1,
    source: 'HR. Muslim 4/2088',
  },
  {
    id: 'pagi-fitrah',
    section: 'pagi',
    title: 'Berada di Atas Fitrah Islam',
    arabic:
      'أَصْبَحْنَا عَلَىٰ فِطْرَةِ الْإِسْلَامِ وَعَلَىٰ كَلِمَةِ الْإِخْلَاصِ، وَعَلَىٰ دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَىٰ مِلَّةِ أَبِينَا إِبْرَاهِيمَ حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ',
    latin:
      "Ashbahnaa 'alaa fithratil islaam wa 'alaa kalimatil ikhlaash, wa 'alaa diini nabiyyinaa Muhammadin shallallaahu 'alaihi wa sallam, wa 'alaa millati abiinaa Ibraahiima haniifan musliman wa maa kaana minal musyrikiin.",
    translation:
      'Di waktu pagi kami berada di atas fitrah Islam, kalimat ikhlas, agama Nabi kami Muhammad ﷺ, dan agama ayah kami Ibrahim, yang berdiri di atas jalan yang lurus, muslim, dan tidak tergolong orang-orang musyrik.',
    repeatCount: 1,
    source: 'HR. Ahmad 5/123',
  },
  {
    id: 'pagi-bika-ashbahnaa',
    section: 'pagi',
    title: 'Doa Kepasrahan di Pagi Hari',
    arabic:
      'اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ',
    latin:
      'Allaahumma bika ashbahnaa wa bika amsainaa wa bika nahyaa wa bika namuutu wa ilaikan nusyuur.',
    translation:
      'Ya Allah, karena-Mu kami berada di pagi hari, karena-Mu kami berada di petang hari, karena-Mu kami hidup, karena-Mu kami mati, dan kepada-Mu kami dibangkitkan.',
    repeatCount: 1,
    source: 'HR. At-Tirmidzi 5/466',
  },
  {
    id: 'pagi-sayyidul-istighfar',
    section: 'pagi',
    title: 'Sayyidul Istighfar (Penghulu Istighfar)',
    arabic:
      'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    latin:
      "Allaahumma anta rabbii laa ilaaha illaa anta khalaqtanii wa anaa 'abduka wa anaa 'alaa 'ahdika wa wa'dika mastatha'tu, a'uudzu bika min syarri maa shana'tu, abuu-u laka bini'matika 'alayya wa abuu-u bidzanbii faghfir lii fa-innahuu laa yaghfirudz dzunuuba illaa anta.",
    translation:
      'Ya Allah, Engkau Rabbku, tiada sesembahan yang berhak disembah kecuali Engkau. Engkau telah menciptakanku dan aku hamba-Mu. Aku setia pada perjanjianku dengan-Mu semampuku. Aku berlindung dari keburukan yang kuperbuat, mengakui nikmat-Mu kepadaku dan mengakui dosaku, maka ampunilah aku. Sesungguhnya tiada yang mengampuni dosa kecuali Engkau.',
    repeatCount: 1,
    source: 'HR. Al-Bukhari 7/150',
  },
  {
    id: 'pagi-afiyah-badan',
    section: 'pagi',
    title: 'Mohon Kesehatan Badan & Berlindung dari Kefakiran',
    arabic:
      'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَٰهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَٰهَ إِلَّا أَنْتَ',
    latin:
      "Allaahumma 'aafinii fii badanii, allaahumma 'aafinii fii sam'ii, allaahumma 'aafinii fii basharii, laa ilaaha illaa anta. Allaahumma innii a'uudzu bika minal kufri wal faqr, wa a'uudzu bika min 'adzaabil qabr, laa ilaaha illaa anta.",
    translation:
      'Ya Allah, sehatkanlah badanku, sehatkanlah pendengaranku, sehatkanlah penglihatanku, tiada sesembahan yang berhak disembah kecuali Engkau. Ya Allah, aku berlindung kepada-Mu dari kekufuran dan kefakiran, dan aku berlindung dari siksa kubur, tiada sesembahan yang berhak disembah kecuali Engkau.',
    repeatCount: 3,
    source: 'HR. Abu Dawud 4/318',
  },
  {
    id: 'pagi-keselamatan-keluarga',
    section: 'pagi',
    title: 'Mohon Keselamatan Agama, Keluarga & Harta',
    arabic:
      'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي وَعَنْ يَمِينِي وَعَنْ شِمَالِي وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي',
    latin:
      "Allaahumma innii as-alukal 'afwa wal 'aafiyata fid dunyaa wal aakhirah. Allaahumma innii as-alukal 'afwa wal 'aafiyata fii diinii wa dunyaaya wa ahlii wa maalii. Allaahummastur 'auraatii wa aamin rau'aatii. Allaahummahfazhnii min baini yadayya wa min khalfii wa 'an yamiinii wa 'an syimaalii wa min fauqii, wa a'uudzu bi'azhamatika an ughtaala min tahtii.",
    translation:
      'Ya Allah, aku memohon ampunan dan keselamatan di dunia dan akhirat, dalam agama, dunia, keluarga, dan hartaku. Ya Allah, tutupilah aibku dan tenteramkanlah aku dari rasa takut. Peliharalah aku dari depan, belakang, kanan, kiri, dan atasku, dan aku berlindung dengan kebesaran-Mu agar tidak dicelakai dari arah bawahku.',
    repeatCount: 1,
    source: 'HR. Abu Dawud & Ibnu Majah',
  },
  {
    id: 'pagi-ilmu-rezeki',
    section: 'pagi',
    title: 'Mohon Ilmu Bermanfaat, Rezeki Halal & Amal Diterima',
    arabic:
      'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا وَرِزْقًا طَيِّبًا وَعَمَلًا مُتَقَبَّلًا',
    latin:
      "Allaahumma innii as-aluka 'ilman naafi'an wa rizqan thayyiban wa 'amalan mutaqabbalaa.",
    translation:
      'Ya Allah, sungguh aku memohon kepada-Mu ilmu yang bermanfaat, rezeki yang halal lagi baik, dan amal yang diterima.',
    repeatCount: 1,
    source: 'HR. Ibnu Majah no. 925',
  },
  {
    id: 'pagi-ya-hayyu',
    section: 'pagi',
    title: 'Mohon Perbaikan Segala Urusan',
    arabic:
      'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَىٰ نَفْسِي طَرْفَةَ عَيْنٍ',
    latin:
      "Yaa hayyu yaa qayyuumu birahmatika astaghiits, ashlih lii sya'nii kullah wa laa takilnii ilaa nafsii tharfata 'ain.",
    translation:
      'Wahai Tuhan Yang Mahahidup dan Maha Berdiri Sendiri, dengan rahmat-Mu aku memohon pertolongan. Perbaikilah segala urusanku dan jangan Engkau serahkan diriku kepada diriku sendiri meskipun hanya sekejap mata.',
    repeatCount: 1,
    source: 'HR. Al-Hakim',
  },
  {
    id: 'pagi-bismillahilladzi',
    section: 'pagi',
    title: 'Perlindungan dari Segala Bahaya',
    arabic:
      'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    latin:
      "Bismillaahil ladzii laa yadhurru ma'asmihii syai-un fil ardhi wa laa fis samaa-i wa huwas samii'ul 'aliim.",
    translation:
      'Dengan nama Allah yang bersama nama-Nya tidak akan berbahaya segala sesuatu di bumi maupun di langit, dan Dialah Yang Maha Mendengar lagi Maha Mengetahui.',
    repeatCount: 3,
    source: 'HR. Abu Dawud & At-Tirmidzi',
  },
  {
    id: 'pagi-radhiitu',
    section: 'pagi',
    title: 'Ikrar Ridha Kepada Allah, Islam & Nabi Muhammad ﷺ',
    arabic:
      'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا',
    latin:
      "Radhiitu billaahi rabbaa, wa bil islaami diinaa, wa bi Muhammadin shallallaahu 'alaihi wa sallama nabiyyaa.",
    translation:
      'Aku ridha Allah sebagai Rabbku, Islam sebagai agamaku, dan Nabi Muhammad ﷺ sebagai nabiku.',
    repeatCount: 3,
    source: 'HR. Ahmad, Abu Dawud & At-Tirmidzi',
  },
  {
    id: 'pagi-subhanallah-wabihamdih',
    section: 'pagi',
    title: 'Tasbih Sebanyak Makhluk-Nya',
    arabic:
      'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    latin:
      "Subhaanallaahi wa bihamdih 'adada khalqih, wa ridhaa nafsih, wa zinata 'arsyih, wa midaada kalimaatih.",
    translation:
      'Mahasuci Allah, aku memuji-Nya sebanyak bilangan makhluk-Nya, sejauh keridhaan-Nya, seberat timbangan Arsy-Nya, dan sebanyak tinta yang menulis kalimat-Nya.',
    repeatCount: 3,
    source: 'HR. Muslim 4/2090',
  },
  {
    id: 'pagi-istighfar-100',
    section: 'pagi',
    title: 'Istighfar & Taubat Harian',
    arabic: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    latin: 'Astaghfirullaaha wa atuubu ilaih.',
    translation: 'Aku memohon ampunan kepada Allah dan aku bertaubat kepada-Nya.',
    repeatCount: 100,
    source: 'HR. Al-Bukhari & Muslim 4/2075',
  },

  // =========================================================================
  // 2. DZIKIR PETANG HARI (Sesuai Buku Do'a & Dzikir Ringkas dalam 24 Jam)
  // =========================================================================
  {
    id: 'petang-ayat-kursi',
    section: 'petang',
    title: 'Ayat Kursi (QS. Al-Baqarah: 255)',
    arabic:
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    latin:
      "Allaahu laa ilaaha illaa huwal hayyul qayyuum, laa ta'khudzuhuu sinatuw wa laa nauum, lahuu maa fis samaawaati wa maa fil ardh, man dzalladzii yasyfa'u 'indahuu illaa bi-idznih, ya'lamu maa baina aidiihim wa maa khalfahum, wa laa yuhiithuuna bisyai-im min 'ilmihii illaa bimaa syaa', wasi'a kursiyyuhus samaawaati wal ardh, wa laa ya-uuduhuu hifzhuhumaa, wa huwal 'aliyyul 'azhiim.",
    translation:
      'Allah, tidak ada tuhan selain Dia. Yang Mahahidup, Yang terus-menerus mengurus (makhluk-Nya), tidak mengantuk dan tidak tidur. Milik-Nya apa yang ada di langit dan apa yang ada di bumi. Tidak ada yang dapat memberi syafaat di sisi-Nya tanpa izin-Nya. Dia mengetahui apa yang di hadapan mereka dan apa yang di belakang mereka, dan mereka tidak mengetahui sesuatu apa pun tentang ilmu-Nya melainkan apa yang Dia kehendaki. Kursi-Nya meliputi langit dan bumi. Dan Dia tidak merasa berat memelihara keduanya, dan Dia Mahatinggi, Mahabesar.',
    repeatCount: 1,
    source: "HR. An-Nasa'i dalam Amal Al-Yaum wa Al-Lailah no. 100",
  },
  
  {
    id: 'petang-al-ikhlas',
    section: 'petang',
    title: 'Surah Al-Ikhlas',
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ',
    latin:
      'Qul huwallaahu ahad. Allaahush shamad. Lam yalid wa lam yuulad. Wa lam yakul lahuu kufuwan ahad.',
    translation:
      'Katakanlah (Muhammad), "Dialah Allah, Yang Maha Esa. Allah tempat meminta segala sesuatu. (Allah) tidak beranak dan tidak pula diperanakkan. Dan tidak ada sesuatu yang setara dengan Dia."',
    repeatCount: 3,
    source: 'HR. Abu Dawud 4/322 & At-Tirmidzi 5/567',
  },
  {
    id: 'petang-al-falaq',
    section: 'petang',
    title: 'Surah Al-Falaq',
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ ۝ وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ',
    latin:
      "Qul a'uudzu birabbil falaq. Min syarri maa khalaq. Wa min syarri ghaasiqin idzaa waqab. Wa min syarrin naffaatsaati fil 'uqad. Wa min syarri haasidin idzaa hasad.",
    translation:
      'Katakanlah, "Aku berlindung kepada Tuhan yang menguasai subuh (fajar), dari kejahatan (makhluk yang) Dia ciptakan, dan dari kejahatan malam apabila telah gelap gulita, dan dari kejahatan (perempuan-perempuan) penyihir yang meniup pada buhul-buhul (talinya), dan dari kejahatan orang yang dengki apabila dia dengki."',
    repeatCount: 3,
    source: 'HR. Abu Dawud 4/322 & At-Tirmidzi 5/567',
  },
  {
    id: 'petang-an-nas',
    section: 'petang',
    title: 'Surah An-Nas',
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ',
    latin:
      "Qul a'uudzu birabbin naas. Malikin naas. Ilaahin naas. Min syarril waswaasil khannaas. Alladzii yuwaswisu fii shuduurin naas. Minal jinnati wan naas.",
    translation:
      'Katakanlah, "Aku berlindung kepada Tuhannya manusia, Raja manusia, sembahan manusia, dari kejahatan (bisikan) setan yang bersembunyi, yang membisikkan (kejahatan) ke dalam dada manusia, dari (golongan) jin dan manusia."',
    repeatCount: 3,
    source: 'HR. Abu Dawud 4/322 & At-Tirmidzi 5/567',
  },
  {
    id: 'petang-amsaynaa',
    section: 'petang',
    title: 'Dzikir Memasuki Waktu Petang',
    arabic:
      'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ. رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَٰذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَٰذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا. رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
    latin:
      "Amsainaa wa amsal mulku lillaah wal hamdulillaah, laa ilaaha illallaahu wahdahuu laa syariika lah, lahul mulku wa lahul hamdu wa huwa 'alaa kulli syai-in qadiir. Rabbi as-aluka khaira maa fii haadzihil lailati wa khaira maa ba'dahaa, wa a'uudzu bika min syarri maa fii haadzihil lailati wa syarri maa ba'dahaa. Rabbi a'uudzu bika minal kasali wa suu-il kibar, rabbi a'uudzu bika min 'adzaabin fin naari wa 'adzaabin fil qabr.",
    translation:
      'Kami telah memasuki waktu petang dan kerajaan hanya milik Allah, segala puji bagi Allah. Ya Rabb, aku memohon kepada-Mu kebaikan malam ini dan kebaikan setelahnya, serta berlindung dari keburukan malam ini dan setelahnya, rasa malas, buruknya masa tua, siksa neraka, dan siksa kubur.',
    repeatCount: 1,
    source: 'HR. Muslim 4/2088',
  },
  {
    id: 'petang-bika-amsaynaa',
    section: 'petang',
    title: 'Doa Kepasrahan di Petang Hari',
    arabic:
      'اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ',
    latin:
      'Allaahumma bika amsainaa wa bika ashbahnaa wa bika nahyaa wa bika namuutu wa ilaikal mashiir.',
    translation:
      'Ya Allah, karena-Mu kami berada di petang hari, karena-Mu kami berada di pagi hari, karena-Mu kami hidup, karena-Mu kami mati, dan kepada-Mu tempat kembali.',
    repeatCount: 1,
    source: 'HR. At-Tirmidzi 5/466',
  },
  {
    id: 'petang-sayyidul-istighfar',
    section: 'petang',
    title: 'Sayyidul Istighfar (Penghulu Istighfar)',
    arabic:
      'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    latin:
      "Allaahumma anta rabbii laa ilaaha illaa anta khalaqtanii wa anaa 'abduka wa anaa 'alaa 'ahdika wa wa'dika mastatha'tu, a'uudzu bika min syarri maa shana'tu, abuu-u laka bini'matika 'alayya wa abuu-u bidzanbii faghfir lii fa-innahuu laa yaghfirudz dzunuuba illaa anta.",
    translation:
      'Ya Allah, Engkau Rabbku, tiada sesembahan yang berhak disembah kecuali Engkau. Engkau telah menciptakanku dan aku hamba-Mu. Ampunilah aku, karena sesungguhnya tiada yang mengampuni dosa kecuali Engkau.',
    repeatCount: 1,
    source: 'HR. Al-Bukhari 7/150',
  },
  {
    id: 'petang-perlindungan-sedih-hutang',
    section: 'petang',
    title: 'Berlindung dari Kesedihan, Kemalasan & Lilitan Utang',
    arabic:
      'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَأَعُوذُ بِكَ مِنَ الْعَجْزِ وَالْكَسَلِ، وَأَعُوذُ بِكَ مِنَ الْجُبْنِ وَالْبُخْلِ، وَأَعُوذُ بِكَ مِنْ غَلَبَةِ الدَّيْنِ وَقَهْرِ الرِّجَالِ',
    latin:
      "Allaahumma innii a'uudzu bika minal hammi wal hazan, wa a'uudzu bika minal 'ajzi wal kasal, wa a'uudzu bika minal jubni wal bukhl, wa a'uudzu bika min ghalabatid daini wa qahrir rijaal.",
    translation:
      'Ya Allah, aku berlindung kepada-Mu dari kesusahan dan kesedihan, dari kelemahan dan rasa malas, dari sifat pengecut dan kikir, serta dari lilitan utang dan penindasan orang.',
    repeatCount: 1,
    source: 'HR. Abu Dawud no. 1555',
  },
  {
    id: 'petang-bismillahilladzi',
    section: 'petang',
    title: 'Perlindungan dari Segala Bahaya',
    arabic:
      'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    latin:
      "Bismillaahil ladzii laa yadhurru ma'asmihii syai-un fil ardhi wa laa fis samaa-i wa huwas samii'ul 'aliim.",
    translation:
      'Dengan nama Allah yang bersama nama-Nya tidak akan berbahaya segala sesuatu di bumi maupun di langit, dan Dialah Yang Maha Mendengar lagi Maha Mengetahui.',
    repeatCount: 3,
    source: 'HR. Abu Dawud & At-Tirmidzi',
  },
  {
    id: 'petang-kalimat-tammat',
    section: 'petang',
    title: 'Perlindungan dengan Kalimat Allah yang Sempurna',
    arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    latin: "A'uudzu bikalimaatillaahit taammaati min syarri maa khalaq.",
    translation:
      'Aku berlindung dengan kalimat-kalimat Allah yang sempurna dari kejahatan makhluk yang diciptakan-Nya.',
    repeatCount: 3,
    source: 'HR. Ahmad 2/290 & Muslim',
  },
  {
    id: 'petang-shalawat',
    section: 'petang',
    title: 'Shalawat Kepada Nabi Muhammad ﷺ',
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ',
    latin: "Allaahumma shalli wa sallim 'alaa nabiyyinaa Muhammad.",
    translation:
      'Ya Allah, sampaikanlah shalawat dan salam kepada Nabi kami Muhammad ﷺ.',
    repeatCount: 10,
    source: 'HR. Ath-Thabrani 10/120',
  },

  // =========================================================================
  // 3. DOA & DZIKIR DALAM 24 JAM (Pilihan Rutinitas Harian Keluarga)
  // =========================================================================
  {
    id: 'harian-bangun-tidur',
    section: 'harian',
    dailyCategory: 'tidur_bangun',
    title: 'Doa Bangun Tidur',
    arabic:
      'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    latin:
      "Alhamdulillaahil ladzii ahyaanaa ba'da maa amaatanaa wa ilaihin nusyuur.",
    translation:
      'Segala puji bagi Allah yang telah menghidupkan kami kembali setelah mematikan kami, dan kepada-Nya kami dibangkitkan.',
    repeatCount: 1,
    source: 'HR. Al-Bukhari & Muslim',
  },
  {
    id: 'harian-sebelum-tidur',
    section: 'harian',
    dailyCategory: 'tidur_bangun',
    title: 'Doa Sebelum Tidur',
    arabic: 'بِسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    latin: 'Bismika allaahumma amuutu wa ahyaa.',
    translation: 'Dengan menyebut nama-Mu ya Allah, aku mati dan aku hidup.',
    repeatCount: 1,
    note: 'Disunnahkan pula menyatukan telapak tangan, membaca Ayat Kursi & Al-Muawwidzat 3× lalu mengusapkannya ke tubuh.',
    source: 'HR. Al-Bukhari & Muslim',
  },
  {
    id: 'harian-masuk-wc',
    section: 'harian',
    dailyCategory: 'rumah_masjid',
    title: 'Doa Masuk Kamar Mandi / WC',
    arabic:
      'بِسْمِ اللَّهِ، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ',
    latin:
      "Bismillaah, allaahumma innii a'uudzu bika minal khubutsi wal khabaa-its.",
    translation:
      'Dengan menyebut nama Allah. Ya Allah, sungguh aku berlindung kepada-Mu dari gangguan setan laki-laki dan setan perempuan.',
    repeatCount: 1,
    source: 'HR. Al-Bukhari 1/45 & Muslim 1/283',
  },
  {
    id: 'harian-keluar-wc',
    section: 'harian',
    dailyCategory: 'rumah_masjid',
    title: 'Doa Keluar Kamar Mandi / WC',
    arabic: 'غُفْرَانَكَ',
    latin: 'Ghufraanaka.',
    translation: 'Aku memohon ampunan-Mu (ya Allah).',
    repeatCount: 1,
    source: 'HR. Abu Dawud & Ibnu Majah',
  },
  {
    id: 'harian-setelah-wudhu',
    section: 'harian',
    dailyCategory: 'rumah_masjid',
    title: 'Doa Setelah Berwudhu',
    arabic:
      'أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ، اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ',
    latin:
      "Asyhadu allaa ilaaha illallaahu wahdahuu laa syariika lahu wa asyhadu anna Muhammadan 'abduhuu wa rasuuluh. Allaahummaj'alnii minat tawwaabiina waj'alnii minal mutathahhiriin.",
    translation:
      'Aku bersaksi bahwa tiada sesembahan yang berhak disembah kecuali Allah semata tiada sekutu bagi-Nya, dan Muhammad adalah hamba dan utusan-Nya. Ya Allah, jadikanlah aku termasuk orang-orang yang bertaubat dan menyucikan diri.',
    repeatCount: 1,
    source: 'HR. Muslim 1/209 & At-Tirmidzi',
  },
  {
    id: 'harian-keluar-rumah',
    section: 'harian',
    dailyCategory: 'rumah_masjid',
    title: 'Doa Keluar Rumah',
    arabic:
      'بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    latin:
      "Bismillaahi tawakkaltu 'alallaah, wa laa haula wa laa quwwata illaa billaah.",
    translation:
      'Dengan menyebut nama Allah, aku bertawakal kepada Allah, dan tiada daya serta kekuatan kecuali dengan pertolongan Allah.',
    repeatCount: 1,
    source: 'HR. Abu Dawud 4/325 & At-Tirmidzi 5/490',
  },
  {
    id: 'harian-masuk-rumah',
    section: 'harian',
    dailyCategory: 'rumah_masjid',
    title: 'Doa Masuk Rumah',
    arabic:
      'بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا',
    latin:
      "Bismillaahi walajnaa, wa bismillaahi kharajnaa, wa 'alallaahi rabbinaa tawakkalnaa.",
    translation:
      'Dengan menyebut nama Allah kami masuk rumah, dengan menyebut nama Allah kami keluar, dan hanya kepada Allah Rabb kami bertawakal.',
    repeatCount: 1,
    source: 'HR. Abu Dawud 4/325',
  },
  {
    id: 'harian-masuk-masjid',
    section: 'harian',
    dailyCategory: 'rumah_masjid',
    title: 'Doa Masuk & Keluar Masjid',
    arabic:
      'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ • اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',
    latin:
      'Masuk: Allaahummaftah lii abwaaba rahmatik • Keluar: Allaahumma innii as-aluka min fadhlik.',
    translation:
      'Masuk: "Ya Allah, bukakanlah bagiku pintu-pintu rahmat-Mu." • Keluar: "Ya Allah, sungguh aku memohon kepada-Mu sebagian dari karunia-Mu."',
    repeatCount: 1,
    source: 'HR. Muslim 1/494 & no. 713',
  },
  {
    id: 'harian-setelah-adzan',
    section: 'harian',
    dailyCategory: 'sholat',
    title: 'Doa Setelah Menjawab Adzan',
    arabic:
      'اللَّهُمَّ رَبَّ هَٰذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ',
    latin:
      "Allaahumma rabba haadzihid da'watit taammah wash shalaatil qaa-imah, aati Muhammadanil wasiilata wal fadhiilah wab'atshu maqaamam mahmuudanil ladzii wa'adtah.",
    translation:
      'Ya Allah, Tuhan pemilik panggilan yang sempurna ini dan sholat yang didirikan, berilah Al-Wasilah dan keutamaan kepada Nabi Muhammad ﷺ, dan bangkitkanlah beliau pada kedudukan terpuji yang telah Engkau janjikan.',
    repeatCount: 1,
    source: 'HR. Al-Bukhari 1/152',
  },
  {
    id: 'harian-dzikir-sholat',
    section: 'harian',
    dailyCategory: 'sholat',
    title: 'Dzikir Ringkas Setelah Sholat Wajib',
    arabic:
      'أَسْتَغْفِرُ اللَّهَ (٣×) • اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    latin:
      'Astaghfirullaah (3x) • Allaahumma antas salaam wa minkas salaam tabaarakta yaa dzal jalaali wal ikraam.',
    translation:
      'Aku memohon ampun kepada Allah (3×). Ya Allah, Engkau Pemberi keselamatan dan dari-Mu keselamatan, Mahasuci Engkau wahai Pemilik keagungan dan kemuliaan. Dilanjutkan Tasbih, Tahmid, Takbir 33× dan Ayat Kursi.',
    repeatCount: 3,
    source: 'HR. Muslim 1/414',
  },
  {
    id: 'harian-setelah-dhuha',
    section: 'harian',
    dailyCategory: 'sholat',
    title: 'Doa Setelah Sholat Dhuha',
    arabic:
      'اللَّهُمَّ اغْفِرْ لِي وَتُبْ عَلَيَّ، إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ',
    latin:
      "Allaahummaghfir lii wa tub 'alayya, innaka antat tawwaabur rahiim.",
    translation:
      'Ya Allah, ampunilah dosaku dan terimalah taubatku. Sesungguhnya Engkau Maha Penerima taubat lagi Maha Penyayang.',
    repeatCount: 1,
    source: 'HR. Al-Bukhari dalam Al-Adab Al-Mufrad no. 619',
  },
  {
    id: 'harian-sebelum-sesudah-makan',
    section: 'harian',
    dailyCategory: 'makan_aktivitas',
    title: 'Doa Sebelum & Setelah Makan',
    arabic:
      'بِسْمِ اللَّهِ • الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَٰذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
    latin:
      "Sebelum: Bismillaah (jika lupa: Bismillaahi fii awwalihii wa aakhirih) • Sesudah: Alhamdulillaahil ladzii ath'amanii haadzaa wa razaqaniihi min ghairi haulin minnii wa laa quwwah.",
    translation:
      'Segala puji bagi Allah yang telah memberiku makanan ini dan memberiku rezeki tanpa daya maupun kekuatan dariku.',
    repeatCount: 1,
    source: 'HR. Abu Dawud & At-Tirmidzi',
  },
  {
    id: 'harian-naik-kendaraan',
    section: 'harian',
    dailyCategory: 'makan_aktivitas',
    title: 'Doa Naik Kendaraan',
    arabic:
      'بِسْمِ اللَّهِ الْحَمْدُ لِلَّهِ، سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَٰذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَىٰ رَبِّنَا لَمُنْقَلِبُونَ',
    latin:
      'Bismillaah alhamdulillaah. Subhaanal ladzii sakhkhara lanaa haadzaa wa maa kunnaa lahuu muqriniin, wa innaa ilaa rabbinaa lamunqalibuun.',
    translation:
      'Dengan nama Allah, segala puji bagi Allah. Mahasuci Allah yang telah menundukkan kendaraan ini bagi kami padahal sebelumnya kami tidak mampu menguasainya, dan sesungguhnya kepada Rabb kami akan kembali.',
    repeatCount: 1,
    source: 'HR. Abu Dawud 3/34 & At-Tirmidzi 5/501',
  },
  {
    id: 'harian-kemudahan-bekerja',
    section: 'harian',
    dailyCategory: 'makan_aktivitas',
    title: 'Doa Mohon Kemudahan dalam Bekerja & Belajar',
    arabic:
      'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    latin:
      "Allaahumma laa sahla illaa maa ja'altahuu sahlaa, wa anta taj'alul hazna idzaa syi'ta sahlaa.",
    translation:
      'Ya Allah, tiada kemudahan kecuali apa yang Engkau jadikan mudah, dan Engkau menjadikan kesedihan/kesulitan itu mudah apabila Engkau kehendaki.',
    repeatCount: 1,
    source: 'HR. Ibnu Hibban no. 2427',
  },
  {
    id: 'harian-penutup-majelis',
    section: 'harian',
    dailyCategory: 'makan_aktivitas',
    title: 'Doa Penutup Setiap Kegiatan (Kaffaratul Majelis)',
    arabic:
      'سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا أَنْتَ، أَسْتَغْفِرُكَ وَأَتُوبُ إِلَيْكَ',
    latin:
      'Subhaanakallaahumma wa bihamdika, asyhadu allaa ilaaha illaa anta, astaghfiruka wa atuubu ilaik.',
    translation:
      'Mahasuci Engkau ya Allah, aku memuji-Mu. Aku bersaksi tiada sesembahan yang berhak disembah kecuali Engkau, aku memohon ampun dan bertaubat kepada-Mu.',
    repeatCount: 1,
    source: "HR. Ahmad & An-Nasa'i",
  },
  {
    id: 'harian-terbebas-hutang',
    section: 'harian',
    dailyCategory: 'perlindungan',
    title: 'Doa Agar Dicukupkan Rezeki Halal & Terbebas Utang',
    arabic:
      'اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ',
    latin:
      "Allaahummakfinii bihalaalika 'an haraamika wa aghninii bifadhlika 'amman siwaak.",
    translation:
      'Ya Allah, cukupilah aku dengan rezeki-Mu yang halal sehingga terhindar dari yang haram, dan kayakanlah aku dengan karunia-Mu selain-Mu.',
    repeatCount: 1,
    source: 'HR. At-Tirmidzi 5/560',
  },
  {
    id: 'harian-ruqyah-sakit',
    section: 'harian',
    dailyCategory: 'perlindungan',
    title: 'Doa Meruqyah Bagian Tubuh yang Sakit',
    arabic:
      'بِسْمِ اللَّهِ (٣×) • أَعُوذُ بِاللَّهِ وَقُدْرَتِهِ مِنْ شَرِّ مَا أَجِدُ وَأُحَاذِرُ (٧×)',
    latin:
      "Bismillaah (3x) • A'uudzu billaahi wa qudratihii min syarri maa ajidu wa uhaadzir (7x).",
    translation:
      'Pegang bagian tubuh yang sakit, baca "Bismillaah" 3 kali, lalu baca "Aku berlindung kepada Allah dan kuasa-Nya dari keburukan yang aku rasakan dan aku khawatirkan" sebanyak 7 kali.',
    repeatCount: 7,
    source: 'HR. Muslim no. 2202',
  },
  {
    id: 'harian-ketika-marah',
    section: 'harian',
    dailyCategory: 'perlindungan',
    title: 'Doa Ketika Marah & Mendapati Hal Kurang Berkenan',
    arabic:
      'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ • قَدَرُ اللَّهِ وَمَا شَاءَ فَعَلَ',
    latin:
      "Saat marah: A'uudzu billaahi minasy syaithaanir rajiim • Saat tertimpa musibah: Qadarullaahi wa maa syaa-a fa'al.",
    translation:
      'Aku berlindung kepada Allah dari godaan setan yang terkutuk. • Ini adalah takdir Allah, dan apa yang Dia kehendaki pasti Dia perbuat.',
    repeatCount: 1,
    source: 'HR. Al-Bukhari & Muslim',
  },
];