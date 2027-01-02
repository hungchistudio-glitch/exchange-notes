import type { InfoCopy } from "@/lib/i18n/info/types";
import type { InterfaceLanguage } from "@/lib/appPreferences";

/** Where the reader is, for the steps to turning a microphone on. */
export type MicPlatform =
  | "ios-home"
  | "ios-safari"
  | "ios-app"
  | "android"
  | "mac-safari"
  | "desktop-chrome"
  | "desktop-firefox";

/**
 * Dictionaries are keyed by interface language, so this equation is correct
 * — and confined to the interface axis. Do not extend it to the learning
 * language: a user learning Spanish can independently read the app in French,
 * and dictionaries are selected by `InterfaceLanguage`, not `LanguageCode`
 * (lib/languages.ts).
 */
export type TranslationLanguage = InterfaceLanguage;

/** One scene of the landing page's YU + MI = Yumi film. */
export type StoryAct = { name: string; title: string; text: string };

export type TranslationDictionary = {
  pocket: {
    shareTitle: string;
    shareNote: string;
    title: string;
    home: string;
    search: string;
    placeholder: string;
    voice: string;
    source: string;
    target: string;
    swap: string;
    speak: string;
    searching: string;
    failed: string;
    result: string;
    save: string;
    saved: string;
    saving: string;
    empty: string;
    voiceReady: string;
    voiceStart: string;
    voiceUnavailable: string;
    preview: string;
    saveFailed: string;
  };
  info: InfoCopy;
  /**
   * What the app says when there is no network.
   *
   * Its own section rather than strings scattered through the screens that
   * need them: being offline is one state, and a reader who meets it on
   * three screens should be told the same thing three times, not three
   * different things.
   */
  offline: {
    title: string;
    body: string;
    needsConnection: string;
    pendingOne: string;
    pendingMany: string;
    /** The network is there but too slow to wait for; the screen is showing the device's copy. A short floating label. */
    weakLabel: string;
    /** Above a kept copy of a list or conversation: when it was saved. {when} is keptToday or a date and time. */
    keptOffline: string;
    keptWeak: string;
    /** {time} is the hour and minute, for a copy saved today. */
    keptToday: string;
  };
  /** What a link to the app or its introduction says when it leaves the app: page titles, link previews and the install description. */
  meta: {
    landingTitle: string;
    landingDescription: string;
    appDescription: string;
  };
  /** The page shown for an address that does not exist. */
  notFound: {
    title: string;
    description: string;
    home: string;
  };
  pwa: {
    title: string;
    subtitle: string;
    benefitInstantTitle: string;
    benefitInstantDescription: string;
    benefitConnectedTitle: string;
    benefitConnectedDescription: string;
    benefitAnywhereTitle: string;
    benefitAnywhereDescription: string;
    installCta: string;
    maybeLater: string;
    gotIt: string;
    iosStepsTitle: string;
    iosStep1: string;
    iosStep2: string;
    iosStep3: string;
    iosStep4: string;
    settingsRowTitle: string;
    settingsRowDescription: string;
    installedRowTitle: string;
    updateReadyTitle: string;
    updateReadyAction: string;
    updateReadyDismiss: string;
  };
  /**
   * The public product introduction shown before sign-in.
   *
   * This belongs in the same dictionary as the app itself: the introduction
   * is the first interface a new reader meets, so leaving it as hand-written
   * English and Chinese copy makes the language picker arrive one screen too
   * late for Spanish, French and Italian readers.
   */
  landing: {
    navigation: {
      ariaLabel: string;
      homeAriaLabel: string;
      start: string;
      opening: string;
    };
    languagePicker: {
      label: string;
      ariaLabel: string;
      loadError: string;
    };
    hero: {
      eyebrow: string;
      title: string;
      intro: string;
      /** The line under the button: what it costs and what it is not. */
      promise: string;
      /** Under the title: what the app is for, in plain words. */
      plainLine: string;
      /** The first screen's card: hear the phrase, tap it, keep it. */
      quick: {
        ariaLabel: string;
        listen: string;
        word: string;
        keep: string;
        kept: string;
        notebook: string;
        more: string;
      };
      /** Each trial step's heading: its one line (Chi, 2026-11-21: 試用區精簡). */
      tour: {
        keepTitle: string;
        understandTitle: string;
        exchangeTitle: string;
        reviewTitle: string;
      };
      /**
       * The hero's trial: the four steps done for real on one phrase, before
       * sign-in. Interface words only; the phrase in five languages is
       * content, in lib/landing/trialPhrases.ts.
       */
      trial: {
        title: string;
        hint: string;
        stepsLabel: string;
        tabs: { keep: string; understand: string; exchange: string; review: string };
        /** {step}. */
        nextStep: string;
        keep: { whereLabel: string; save: string; saved: string; update: string };
        /** remove: {phrase}. */
        notebook: { title: string; empty: string; remove: string };
        listen: {
          play: string;
          playing: string;
          voice: string;
          automatic: string;
          speed: string;
          natural: string;
          slow: string;
          unsupported: string;
          /** {language}. */
          noVoice: string;
        };
        compare: { title: string; label: string };
        exchange: {
          cardLabel: string;
          cardFooter: string;
          copy: string;
          copied: string;
          copyFailed: string;
          share: string;
          replyTitle: string;
          /** {word}. */
          keepWord: string;
          /** {word}. */
          keptWord: string;
        };
        review: {
          empty: string;
          keepAndReview: string;
          /** {n} and {total}. */
          progress: string;
          prompt: string;
          reveal: string;
          again: string;
          gotIt: string;
          /** What the app's scheduler does with "again": ten minutes. */
          againResult: string;
          /** And with a first "good": a day, then longer. */
          gotItResult: string;
          next: string;
          done: string;
          restart: string;
        };
      };
      cta: string;
      /**
       * One phrase's journey, the hero's example. The phrase is in a
       * language other than the reader's, so every reader meets a foreign
       * word; each language picks its own.
       */
      journey: {
        phrase: string;
        /** BCP-47, for the phrase and its reading. */
        phraseLang: string;
        reading: string;
        keep: {
          /** Where it was met: the trial's editable default. */
          where: string;
          whyLabel: string;
          why: string;
        };
        understand: {
          label: string;
          meaningLabel: string;
          meaning: string;
          toneLabel: string;
          tone: string;
          cultureLabel: string;
          culture: string;
          equivalentLabel: string;
          equivalent: string;
        };
        exchange: {
          friend: string;
          reply: string;
          replyWord: string;
          /** BCP-47 for replyWord. */
          replyLang: string;
          /** What replyWord means, in the reader's language. */
          replyMeaning: string;
          insight: string;
        };
      };
    };
    /** YU + MI = Yumi: the origin film under the hero. */
    /** The egg a visitor hatches, and living with whoever comes out (components/landing/sections/PetShowcase.tsx). */
    pets: {
      eyebrow: string;
      title: string;
      description: string;
      stageLabel: string;
      wordsLabel: string;
      begin: string;
      clueColour: string;
      clueVoice: string;
      opening: string;
      met: string;
      touch: string;
      touchHint: string;
      growth: string;
      /** A word kept becomes a capsule it eats: what that does, what one is worth here, the key and its whole name. */
      feedTitle: string;
      feedHint: string;
      keep: string;
      keepWord: string;
      formsTitle: string;
      /** What there is to do with it, one at a time under its stage. */
      tabsLabel: string;
      tabs: { feed: string; forms: string; talk: string };
      again: string;
      words: string;
      hatched: string;
      takeHome: string;
      homeNote: string;
      /** Over the shadows of the six who did not come out. */
      waiting: string;
      waitingLine: string;
      careTitle: string;
      /** Forgetting, the day's wish, the diary, and calling one over: the four small cards. */
      care: ReadonlyArray<{ title: string; line: string }>;
    };
    story: {
      eyebrow: string;
      title: string;
      intro: string;
      ariaLabel: string;
      play: string;
      pause: string;
      replay: string;
      chaptersLabel: string;
      /** {n} and {total}. */
      sceneLabel: string;
      acts: [StoryAct, StoryAct, StoryAct, StoryAct, StoryAct];
      tryOn: {
        title: string;
        hint: string;
        takeOff: string;
        /** {n}. */
        cookies: string;
      };
      endTitle: string;
      endText: string;
      endAction: string;
      endHint: string;
      /** Scene 5: the word Yumi sees on landing, kept with a tap. */
      keep: {
        tap: string;
        sign: string;
        byYou: string;
        byYumi: string;
      };
    };
    notes: {
      eyebrow: string;
      title: string;
      description: string;
      previewAriaLabel: string;
      date: string;
      /**
       * BCP-47 for the language the note opens in (the reader's own, or
       * Chinese for English readers). The sentences themselves are content,
       * in lib/landing/noteSamples.ts.
       */
      translationLang: string;
      privateNote: string;
      viewLabel: string;
      listen: string;
      playing: string;
      listenSentence: string;
      lookupHint: string;
      close: string;
      /** The feeling the note's word names, in the reader's language. */
      meaning: string;
    };
    exchange: {
      eyebrow: string;
      title: string;
      description: string;
      previewAriaLabel: string;
      you: string;
      friend: string;
      /** The note's word, carried on: in a language that is not the reader's. */
      word: string;
      /** BCP-47 for word. */
      wordLang: string;
      reading: string;
      meaning: string;
      /** {friend}. */
      send: string;
      /** {friend}. */
      sent: string;
      waiting: string;
      arrived: string;
      save: string;
      /** {friend}. */
      saved: string;
      again: string;
      listen: string;
      playing: string;
    };
    yumi: {
      eyebrow: string;
      title: string;
      description: string;
      previewAriaLabel: string;
      message: string;
      translation: string;
      /** The same word the note and the exchange carry. */
      reviewWord: string;
      /** BCP-47 for reviewWord. */
      reviewLang: string;
      reviewReading: string;
      reviewMeaning: string;
      reviewHint: string;
      reveal: string;
      again: string;
      gotIt: string;
      /** What the app's scheduler does with a first "good": a day, then longer. */
      gotItReaction: string;
      /** And with "again": ten minutes. */
      againReaction: string;
      restart: string;
      touchHint: string;
      listen: string;
      playing: string;
    };
    lens: {
      eyebrow: string;
      title: string;
      subtitle: string;
      pickerAriaLabel: string;
      previewAriaLabel: string;
      listen: string;
      playing: string;
      cosmicBadge: string;
      menu: {
        label: string;
        blurb: string;
        detailOne: string;
        detailTwo: string;
        detailThree: string;
        demoSource: string;
        demoName: string;
        demoIpa: string;
        demoPrice: string;
        demoSecondSource: string;
        demoSecondName: string;
        demoSecondPrice: string;
        demoSecondIpa: string;
        hint: string;
        demoConfidence: string;
      };
      target: {
        label: string;
        blurb: string;
        detailOne: string;
        detailTwo: string;
        detailThree: string;
        demoSelected: string;
        demoCandidate: string;
        /** What each of the three frames reads as: the big middle frame first, and chosen. */
        demoOptions: [string, string, string];
        hint: string;
      };
    };
    closing: {
      title: string;
      titleSecond: string;
      description: string;
      cta: string;
    };
  };
  onboarding: {
    back: string;
    continue: string;
    name: {
      title: string;
      displayNameLabel: string;
      displayNamePlaceholder: string;
      usernameLabel: string;
      usernamePlaceholder: string;
      usernameHint: string;
      checkingAvailability: string;
      idAvailable: string;
      idTaken: string;
      idCheckError: string;
      addPhoto: string;
      changePhoto: string;
      photoImageError: string;
      photoSizeError: string;
      photoUploadError: string;
      saveError: string;
    };
    appLanguage: {
      loadError: string;
    };
    languages: {
      title: string;
      nativeLabel: string;
      learningLabel: string;
      previewPrimary: string;
      sameLanguageHint: string;
      completeError: string;
    };
    confirm: {
      appLanguageLabel: string;
      note: string;
      cta: string;
    };
  };
  common: {
    back: string;
    close: string;
    cancel: string;
    confirm: string;
    save: string;
    saving: string;
    delete: string;
    edit: string;
    share: string;
    send: string;
    source: string;
    loading: string;
    error: string;
    clearField: string;
    /** A long text cut to a few lines, and the key that shows all of it. */
    showFullText: string;
    showLess: string;
    /** A speaker key: ▶ before it plays, ■ while it does (Chi, 2026-11-14). */
    play: string;
    stop: string;
    /** The one switch, for the whole app, that says sentences a word at a time. */
    wordByWord: string;
  };

  /** The sheet every "send to a partner" flow opens to pick a friend. */
  friendPicker: {
    title: string;
    retry: string;
    empty: string;
    loginRequired: string;
    loadFailed: string;
  };

  auth: {
    language: {
      eyebrow: string;
      title: string;
      subtitle: string;
      englishTitle: string;
      englishDescription: string;
      continue: string;
    };

    login: {
      /** Home's greeting after a sign-in (SignInRelay); {name} is the reader's. */
      welcomeBack: string;
      welcomeBackPlain: string;
      /** The same, for a reader who has just finished the onboarding. */
      welcomeFirst: string;
      welcomeFirstPlain: string;
      title: string;
      subtitle: string;
      googleSubtitle: string;
      /** {terms} and {privacy} become links to those pages. */
      legalNotice: string;
      googleSubmit: string;
      googleSubmitting: string;
      email: string;
      genericError: string;
    };
  };

  tutorial: {
    rowTitle: string;
    rowDescription: string;
    rowValue: string;
    homeButton: string;
    open: string;
    skip: string;
    back: string;
    next: string;
    finish: string;
    close: string;
    stepLabel: string;
    replay: string;

    /*
     * The tour you do rather than read.
     *
     * The stepped overlay stays for the two things that have to happen
     * before anything else can — welcome, and choosing the two languages —
     * and hands over to this on the home screen, where the rest of it is
     * things the reader performs: open the ring, look a word up, keep it,
     * feed it to her. Each step waits for the real event, so the copy can
     * say "now do it" and mean it.
     */
    coach: {
      /*
       * The tour is three steps and a choice (sixth edition, Chi,
       * 2026-12-09: 三步核心). `label` takes {current} and {total}; the
       * closing choice wears `allDone` instead.
       */
      label: string;
      allDone: string;
      /** Ends the whole tour. */
      skip: string;
      /** Moves past one step that waits for something the reader cannot do now. */
      skipStep: string;
      next: string;
      /** The key that puts away a page's first-visit tip. */
      tipDismiss: string;
      finish: string;
      /** Said once, briefly, when a step is satisfied. */
      done: string;
      /** The door on a home-screen step, when the reader is somewhere else. */
      backHome: string;
      /**
       * Said on the keep step when the lookup came back without a meaning,
       * so there is nothing to keep. Offers another word or the next step
       * instead of waiting for a save that cannot happen.
       */
      unavailable: string;
      /**
       * The label on the steps shown to a reader who finished an earlier
       * edition of the tour: only what is new. Takes {current} and {total}.
       */
      whatsNew: string;
      /** A step that needs Standard, and the key that switches. */
      needsStandard: string;
      toStandard: string;
      /** The two looks on the closing choice. */
      useStandard: string;
      useCosmic: string;
      steps: {
        /**
         * Opening the dial, turning it, and going in by a tap on a key, as a
         * checklist ticked as each happens. `tasks` are its three lines.
         */
        meet: { body: string; tasks: { open: string; turn: string; enter: string } };
        /**
         * The first step (seventh edition, Chi, 2026-12-28: 導覽第一步直接給
         * 字卡): words kept with a tap each, and the reader's first egg
         * hatches. Home's tip for a first egg still waiting says the same.
         * `body`, `left` and `met` take {count}, the words still to go;
         * `met` {name}, who came home from the landing page; `plain` is for
         * a reader with no first egg; `keep` and `kept` name a card, {word}.
         */
        words: {
          body: string;
          leftOne: string;
          leftOther: string;
          metOne: string;
          metOther: string;
          ready: string;
          plain: string;
          keep: string;
          kept: string;
          harder: string;
          failed: string;
          later: string;
        };
        ask: { body: string };
        /** tag: the few words on the light over the search sheet's Save. */
        keep: { body: string; tag: string };
        /*
         * One-time tips (PageTip.tsx) for what the tour no longer walks
         * through, each said where it is first met.
         */
        /** A letter capsule on Home, and how to feed it to her. */
        feed: { body: string };
        /** Saying a word into the search field instead of typing it. */
        voice: { body: string };
        /** The library, and what each cell of its Daily Focus is. */
        library: { body: string; action: string };
        /** Yumi's halo on the library page: a key for each feature. */
        halo: { body: string };
        /** tag: the few words on the light while a review card is up. */
        review: { body: string; action: string; tag: string };
        pronunciation: { body: string; action: string };
        share: { body: string; action: string };
        notes: { body: string; action: string };
        discover: { body: string; action: string };
        settings: { body: string; action: string };
        /** Edition 4: Japanese and Korean, and 讀音顯示 in Settings. */
        readings: { body: string; action: string };
        /** Inside the iPhone app only: the widget and the share sheet. */
        pocket: { body: string };
        /** The shop: trying a piece on, buying, and where energy comes from. */
        shop: { body: string };
        /** The games and what they earn. */
        games: { body: string };
        /** The closing choice of look; may name {standard} and {cosmic}. */
        choose: { body: string };
      };
    };

    steps: {
      meet: { title: string; body: string };
      setup: {
        title: string;
        body: string;
        appLanguageLabel: string;
        learningLabel: string;
        note: string;
        saveError: string;
      };
    };
  };

  navigation: {
    vocabulary: string;
    messages: string;
    home: string;
    discover: string;
    settings: string;
    /** The dock's centre slot, everywhere except the home screen itself. */
    search: string;
    /* Two sections the dock never had a key for. The ring does: notes was
       reachable only from one link on the home screen, and the speech lab
       only from a home module. */
    notes: string;
    pronunciation: string;
    /** The ring's eighth key, and the panel's. Not /pronunciation/review. */
    review: string;
    /** The dock's fifth key: everything that is not one of the other four. */
    allFeatures: string;
    /** Reached through Messages and the sheet; it is not Messages. */
    friends: string;
    primaryLabel: string;
  };

  /*
   * The Universal Lexicon — one field for "what is this?", wherever the
   * reader is standing.
   *
   * Shared word for word by every search surface. The inline home field, the
   * app-wide sheet and the Cosmic OmniLexicon differ in what they draw and in
   * nothing they say, so a sentence written once here is used everywhere.
   */
  lexicon: {
    open: string;
    /** Takes the learning language's own localized name. */
    fieldPlaceholderLanguage: string;
    inputAriaLabel: string;

    modeType: string;
    modeVoice: string;
    modeCamera: string;

    search: string;
    clear: string;
    close: string;
    cancel: string;

    emptyTitle: string;
    emptyDescription: string;
    searching: string;
    /** Shown while a busy model is waited out before one more try. */
    retrying: string;
    /**
     * Every AI model has used today's quota. {time} is when it comes back,
     * already formatted for the reader's locale and time zone.
     */
    quotaTitle: string;
    quotaDetail: string;
    listening: string;
    offlineTitle: string;
    offlineDescription: string;
    errorTitle: string;
    errorDescription: string;
    lookupFailedError: string;
    signInError: string;
    tooLongError: string;
    retry: string;

    yourVocabulary: string;
    dictionary: string;
    savedOn: string;
    openWord: string;
    reviewWord: string;
    listen: string;
    /**
     * Yumi, right under the field while a lookup runs: at once ({term} is
     * the word asked), after four seconds, and after ten.
     */
    lookingUp: string;
    stillLooking: string;
    takingLong: string;
    /** Under Save once a word is kept: the way to the vocabulary page. */
    viewMyWords: string;
    /** Over today's theme words under the empty search. {theme} is the theme's name. */
    themeWords: string;

    save: string;
    saving: string;
    saved: string;
    alreadySaved: string;
    openSavedWord: string;
    noTranslation: string;
    noTranslationDetail: string;
    dailyLimitTitle: string;
    dailyLimitDetail: string;
    lowConfidence: string;
    basicTranslation: string;
    exampleWhenKept: string;
    /** The answer without the AI, while the AI is still being asked. */
    earlyAnswer: string;
    onDevicePending: string;
    onDeviceFinal: string;
    example: string;
    share: string;
    /** Shown in place of `share` when the text went to the clipboard. */
    copied: string;
    send: string;

    languageLabel: string;
    changeLanguage: string;
    chooseLanguage: string;
    chooseLanguageDescription: string;

    sentenceTitle: string;
    phraseTitle: string;
    translationTitle: string;
    worthKeeping: string;
    /** Takes the phrase itself. */
    savePhrase: string;
    sentenceNotSavable: string;

    /** The microphone, while it listens and while Yumi works out what was said. */
    voice: {
      listening: string;
      /** Under the caption: how to finish. */
      listeningHint: string;
      understanding: string;
      stop: string;
      noSpeech: string;
      notUnderstood: string;
      unavailable: string;
      limit: string;
      micDenied: string;
      /** Another app holds the microphone (a call, a recording, Siri). */
      micBusy: string;
      /** No microphone at all. */
      micMissing: string;
      /** After micDenied: the key that opens the guide to turning it on. */
      micHowTo: string;
      /** The key's name while it is held down (push to talk). */
      holding: string;
      /** Added to the key's title: that it can also be held. */
      holdHint: string;
      /** A weak signal: the phone's own recogniser answered. */
      weakLocal: string;
      /** No signal: the recording is kept and heard later. */
      queued: string;
      /** Before Yumi's words for a sentence the phone answered first. */
      better: string;
      useBetter: string;
      /** components/voice/MicGuide.tsx: where to turn the microphone on. */
      guide: {
        title: string;
        intro: string;
        youAreOn: string;
        other: string;
        platforms: Record<MicPlatform, string>;
        steps: Record<MicPlatform, string[]>;
        retry: string;
        trying: string;
        works: string;
        stillDenied: string;
        busy: string;
        missing: string;
        close: string;
        /** When the refusal is the iPhone's audio, not a setting (WebKit bug 319706). */
        notSettings: string;
        reload: string;
      };
    };

    /** Yumi's reading of a sentence. */
    insight: {
      title: string;
      more: string;
      less: string;
      literal: string;
      tone: string;
      implied: string;
      context: string;
      phrases: string;
    };

    onboardingTitle: string;
    onboardingDescription: string;
    onboardingDismiss: string;
  };

  /*
   * Yumi Cosmic Mode. Each room carries both its deck name and the plain name
   * of the feature it opens, so nobody has to guess that "Scanner Bay" is the
   * camera. Counts are the app's real numbers — there is no copy here for
   * anything the system does not actually know.
   */
  cosmic: {
    deck: {
      eyebrow: string;
      title: string;
      subtitle: string;
      edition: string;
      coreLabel: string;
      dockLabel: string;
      roomsLabel: string;
      readoutLexicon: string;
      readoutDue: string;
      readoutLearning: string;
      /** The home's orbit key, which folds the six features away (Chi, 2026-11-12). */
      orbitOpen: string;
      orbitClose: string;
      /** Shown once beside the key, the first time a reader meets it. */
      orbitHint: string;
    };
    rooms: {
      lexicon: { name: string; familiar: string; description: string };
      mission: { name: string; familiar: string; description: string };
      scanner: { name: string; familiar: string; description: string };
      comms: { name: string; familiar: string; description: string };
      earth: { name: string; familiar: string; description: string };
      memory: { name: string; familiar: string; description: string };
    };
    status: {
      nothingDue: string;
      unreadMessages: string;
      loading: string;
    };
    transition: {
      entering: string;
      leaving: string;
    };
    mission: {
      launching: string;
      completeEyebrow: string;
    };
    omni: {
      label: string;
      placeholder: string;
      /*
       * Two ways of not understanding a language, chosen by the language
       * rather than by which of two it is. A script you cannot sound out is
       * something you *saw*; one you can read but not follow is something you
       * *heard*. Both take the language's own localized name.
       */
      placeholderUnreadable: string;
      placeholderHeard: string;
      inputText: string;
      inputVoice: string;
      submit: string;
      clear: string;
      listening: string;
      scanning: string;
      degraded: string;
      save: string;
      saved: string;
      share: string;
      copied: string;
      sendToFriend: string;
    };
    hud: {
      eyebrow: string;
      title: string;
      accuracy: string;
      retention: string;
      dailyGoal: string;
      mastered: string;
      reviewed: string;
      /** Shown when the history has loaded and holds no reviews at all. */
      noReadings: string;
    };
  };

  discover: {
    /** Under a story's summary: what the glow means and what a held word does. */
    knownWordsHint: string;
    title: string;
    eyebrow: string;
    subtitle: string;

    dailyNewsTitle: string;
    speechSpeed: string;

    vocabulary: string;

    saveToNotes: string;
    saving: string;
    saved: string;
    saveError: string;
    sendToPartner: string;
    sentToPartner: string;
    quizSoon: string;
    quizSoonTitle: string;

    sameBatchNotice: string;
    tryAgain: string;
    loadFallbackError: string;
    notGeneratedError: string;

    justNow: string;
    minutesAgo: string;
    hoursAgo: string;
    recently: string;

    readEnglishAriaLabel: string;
    readChineseAriaLabel: string;
    readVocabWordAriaLabel: string;
    readVocabChineseAriaLabel: string;

    sendToFriendAriaLabel: string;
    loginRequiredError: string;
    loadFriendsError: string;
    sendToPartnerError: string;

    loading: string;

    emptyTitle: string;
    emptyDescription: string;

    categories: {
      world: string;
      business: string;
      technology: string;
      science: string;
      health: string;
      culture: string;
      art: string;
      fashion: string;
      environment: string;
      politics: string;
      general: string;
      taiwan: string;
      japan: string;
      korea: string;
    };

    latestStoriesLabel: string;
    keyWordsLabel: string;
    keyWordsLabelOne: string;
    moreActionsAriaLabel: string;
    openSource: string;
    shareStory: string;
    shareCopied: string;
    hideStory: string;
    save: string;
    speedSlow: string;
    speedNatural: string;
    speedFast: string;
    vocabularyDrawerTitle: string;
    vocabularyDrawerDescription: string;

    signalControlsEyebrow: string;
    signalControlsTitle: string;
    signalControlsClose: string;
    signalControlsSpeed: string;
    signalControlsTopics: string;
    signalControlsAllTopics: string;
    signalControlsOpen: string;
    radarLabel: string;
    radarIdle: string;
    radarScanning: string;
    radarSyncing: string;
    radarSuccess: string;
    radarError: string;
    radarOffline: string;
    refreshAction: string;
    playFullStory: string;
    stopStory: string;
    playFullStoryAriaLabel: string;

    addedToVocabulary: string;
    addToVocabularyAriaLabel: string;
    wordAlreadySaved: string;
    wordAlreadySavedAriaLabel: string;
    saveWordError: string;
    saveWordLoginError: string;

    exploreImageLabel: string;
    exploreImageLabelOne: string;
    /** The comprehension scanner on each story (Chi, 2026-11-28). */
    comprehension: { label: string; newWords: string; aria: string };
    /** The laser scan of a held word, and its hologram tag. */
    laser: { scanning: string; noQuick: string; full: string; inLibrary: string; fromStory: string; close: string };
    /** Today's signal map: where each story comes from. */
    starMap: {
      open: string;
      title: string;
      subtitle: string;
      stories: string;
      storyOne: string;
      receiver: string;
      legendPlates: string;
      legendNight: string;
      cities: { london: string; newYork: string; amsterdam: string; taipei: string; tokyo: string; seoul: string };
    };
  };

  capture: {
    backToVocabulary: string;
    backToHome: string;
    eyebrow: string;
    title: string;
    description: string;
    reset: string;
    identify: string;
    identifying: string;

    progress: {
      ariaLabel: string;
      photo: string;
      review: string;
      save: string;
    };

    source: {
      photoLibrary: string;
    };

    camera: {
      cancel: string;
      captureAriaLabel: string;
      closeCameraAriaLabel: string;
      selectedObjectAlt: string;
      /*
       * The target camera's own vocabulary. `focusHint` and `opening` went
       * with the overlay this replaced: there is no separate "opening the
       * camera" screen any more (the camera paints its own black from the
       * first frame), and the fixed centre reticle became a target the
       * reader chooses.
       */
      torchOn: string;
      torchOff: string;
      importFile: string;
      upload: string;
      uploadPhotos: string;
      uploadFiles: string;
      zoom: string;
      /** Carries {level}, already formatted — "0.5", "1", "2.4". */
      zoomLevel: string;
      targetHint: string;
      selectedTarget: string;
      candidateTarget: string;
      focused: string;
      /*
       * Without a trailing ellipsis. AnalysingTargetIndicator draws the dots
       * itself and animates them one at a time, so a "…" written into the
       * string here would render as "Analysing target…..." and would make
       * the pill jump as the animated ones cycled.
       */
      analysing: string;
      /** On a frozen frame nothing could be read from. */
      retake: string;
      retry: string;
      confirmTarget: string;
      resetZoom: string;
      /* Only ever shown for a source with pages — a document, never a photo. */
      previousPage: string;
      nextPage: string;
      /** Carries {page} and {count}. */
      pageLabel: string;
    };

    analysis: {
      title: string;
      description: string;
    };

    result: {
      eyebrow: string;
      title: string;
      confidence: string;
      englishWord: string;
      traditionalChinese: string;
      partOfSpeech: string;
      collection: string;
      englishExample: string;
      chineseExample: string;
      saving: string;
      saved: string;
      saveToVocabulary: string;
      sendToPartner: string;
    };

    categories: {
      people: string;
      other: string;
    };

    partners: {
      eyebrow: string;
      title: string;
      closeAriaLabel: string;
    };

    errors: {
      cameraPermissionDenied: string;
      noCamera: string;
      cameraInUse: string;
      cameraUnavailable: string;
      processImage: string;
      selectImage: string;
      imageTooLarge: string;
      captureImage: string;
      identifyImage: string;
      identifyBusy: string;
      /** Google's AI is unavailable: {minutes} until it is likely back. */
      identifyGoogleDown: string;
      /** The day's free Google allowance is spent: back at {time}. */
      identifyGoogleQuota: string;
      identifyDailyLimit: string;
      identifyTimeout: string;
      loginBeforeSave: string;
      duplicateWord: string;
      saveWord: string;
      loginBeforeShare: string;
      loadPartners: string;
    };
  };

  home: {
    greeting: {
      morning: string;
      afternoon: string;
      evening: string;
    };
    /** The tap that opens the ring, shown until it has been used once. */
    yumiHint: string;
    /** The tag beside Yumi while a mouse is over her: at rest, and while she is answering (a click takes the reader home). */
    yumiHover: string;
    yumiHoverHome: string;
    panelTitle: string;
    panelLearning: string;
    panelDiscover: string;
    panelPeople: string;
    panelMine: string;
    toolMenu: string;
    /* The key to today's cards on both homes (Chi, 2026-12-28: 首頁放明顯的複習鍵): {count} is what is due, {amount} what one word pays. */
    reviewKeyOne: string;
    reviewKeyOther: string;
    reviewPays: string;
    /** Said after it while one of Yumi's little ones is still growing. */
    reviewFeeds: string;
    /** Today's story and the quick sort on both homes (Chi, 2027-01-01), in half a phone's width each: {count} is three words or more in the story, more than ten to sort. The sort's name is quickSort.title. */
    ways: { story: string; storyReady: string; storyFrom: string; sortLeft: string };

    hero: {
      title: string;
      description: string;
    };

    yumi: {
      statusWaiting: string;
      hintWaiting: string;
      statusCurious: string;
      hintOneWord: string;
      statusHappy: string;
      hintWordsToday: string;
      statusDancing: string;
      hintThreeWords: string;
      statusExcited: string;
      hintWordsCount: string;
      statusHungry: string;
      hintHungry: string;
      statusSad: string;
      hintSad: string;
      statusGrumpy: string;
      hintGrumpy: string;
      statusLonely: string;
      hintLonely: string;
      statusSleeping: string;
      hintSleeping: string;
      statusWelcomeBack: string;
      hintWelcomeBack: string;
      reactionCurious: string;
      reactionHappy: string;
    };

    dailyFocus: {
      eyebrow: string;
      cardEyebrow: string;
      wordReady: string;
      wordsReady: string;
      caughtUp: string;
      retention: string;
      accuracy: string;
      continueReview: string;
      progressLabel: string;
    };

    todayWord: {
      eyebrow: string;
      title: string;
      allWords: string;
      continueLearning: string;
      englishPronunciation: string;
      zhuyin: string;
      example: string;
      untitledWord: string;
      carouselRole: string;
      emptyHeading: string;
      emptyDescription: string;
      previousWord: string;
      nextWord: string;
      /** The back of a card in the library's book: its meaning. */
      meaning: string;
      /** Under the library's book of cards. */
      bookHint: string;
      orderLabel: string;
      orderNewest: string;
      orderDue: string;
      orderOldest: string;
      orderShuffle: string;
      orderCollections: string;
      autoSpeak: string;
      wheelOpen: string;
      wheelClose: string;
      wheelHint: string;
      riffle: string;
      indexLabel: string;
      indexDue: string;
      gradeAgain: string;
      gradeGood: string;
      gradeFailed: string;
      collect: string;
    };

    quickStart: {
      eyebrow: string;
      title: string;
      review: string;
      capture: string;
      wordReady: string;
      wordsReady: string;
      caughtUp: string;
    };

    pronunciation: {
      eyebrow: string;
      title: string;
      description: string;
    };

    progress: {
      eyebrow: string;
      title: string;
      word: string;
      words: string;
      continueReview: string;
      accuracy: string;
      retention: string;
      mastered: string;
      practice: string;
      totalReviews: string;
      totalReviewsOne: string;
      memoryStrength: string;
      wordsCompleted: string;
      wordsToRevisit: string;
    };

    community: {
      eyebrow: string;
      title: string;
      findFriends: string;
      description: string;
    };

    notes: {
      eyebrow: string;
      title: string;
      spaceTitle: string;
      newNote: string;
      emptyTitle: string;
      emptyDescription: string;
      deleteNote: string;
      viewAll: string;
      composerTitle: string;
      composerDescription: string;
      originalLabel: string;
      originalPlaceholder: string;
      languageLabel: string;
      detectedHint: string;
      personalMeaning: string;
      personalMeaningPlaceholder: string;
      contextLabel: string;
      contextPlaceholder: string;
      tagsLabel: string;
      tagsPlaceholder: string;
      sourceLabel: string;
      sourcePlaceholder: string;
      privateLabel: string;
      privateDescription: string;
      saveError: string;
      libraryTitle: string;
      libraryDescription: string;
      searchPlaceholder: string;
      allNotes: string;
      mine: string;
      sharedWithMe: string;
      noResults: string;
      retry: string;
      loadError: string;
      detailEyebrow: string;
      viewIn: string;
      yumiTitle: string;
      yumiDescription: string;
      interpret: string;
      interpreting: string;
      interpretError: string;
      naturalTranslation: string;
      meaning: string;
      localExpressions: string;
      tone: string;
      culturalNuance: string;
      usageExamples: string;
      warnings: string;
      sharedBy: string;
      saveToMyNotes: string;
      savedToMyNotes: string;
      saveCopyError: string;
      shareTitle: string;
      shareDescription: string;
      noFriends: string;
      viewOnly: string;
      shareError: string;
      deleteConfirm: string;
    };
  };

  /**
   * The /speak page — the one the Scriptable widget and a shared link open.
   *
   * Public, so its copy follows the interface language stored on the device
   * rather than a profile. What it says a word *in* comes from the link.
   */
  /** Listening mode: today's due words and the news, read one after another (2026-11-15). */
  listen: {
    eyebrow: string;
    title: string;
    subtitle: string;
    sources: string;
    all: string;
    words: string;
    news: string;
    wordKind: string;
    newsKind: string;
    play: string;
    pause: string;
    next: string;
    previous: string;
    progress: string;
    upNext: string;
    empty: string;
    done: string;
    again: string;
    screenOn: string;
    open: string;
  };

  /** The weak-spot radar on the review page (2026-11-15). */
  weakSpots: {
    title: string;
    axes: {
      recall: string;
      retention: string;
      listening: string;
      speaking: string;
      growth: string;
    };
    /** An axis with nothing to measure yet. */
    noData: string;
    weakest: string;
    words: string;
    practiceWords: string;
    noWords: string;
    sounds: string;
    noSounds: string;
  };

  /** The library as a star chart (2026-11-15). */
  /**
   * Word Yumi, the library as a sculpture of Yumi (Chi, 2026-11-28). It
   * replaced the library's star map (2026-11-29: star map 可以刪掉).
   */
  wordYumi: {
    eyebrow: string;
    kinds: {
      people: string;
      objects: string;
      actions: string;
      other: string;
    };
    zoomIn: string;
    zoomOut: string;
    openWord: string;
    title: string;
    subtitle: string;
    counts: string;
    countsAll: string;
    countsOne: string;
    all: string;
    filterLabel: string;
    empty: string;
    emptyAction: string;
    reset: string;
    stageLabel: string;
    stageLabelOne: string;
    search: string;
    /** What a phone's search finds, as keys under it. */
    matches: string;
    nothingFound: string;
    /** Under her (Chi, 2026-12-31): her tiles that are lit, and how many words are remembered well, or fading. */
    lit: string;
    litAll: string;
    strong: string;
    fading: string;
    listLabel: string;
    more: string;
    partOfSpeech: string;
    status: string;
    noPartOfSpeech: string;
    noExample: string;
    noMeaning: string;
    review: string;
    reviewNone: string;
    chooseGroup: string;
    pending: string;
    entry: string;
    entryLabel: string;
    closeCard: string;
    /** Where the 3D view cannot be drawn: the list is the view. */
    fallback: string;
    /** The device has taken the 3D view back, for now. */
    lost: string;
    retry: string;
    /** On the reticle that closes on a word (2026-11-29: 選字鎖定). */
    lock: string;
    /** Back from a review: the words it changed turn over (2026-11-29: 狀態波). */
    wave: string;
    waveOne: string;
    /** The chosen word's lines to the rest of its group (2026-11-29: 資料連線). */
    links: string;
    linksOne: string;
    /** The phone's word sheet: pulled up, let down (2026-11-29: 手機版面). */
    sheetMore: string;
    sheetLess: string;
    /** Study in Word Yumi (Chi, 2026-11-29: 真正能實用). */
    due: string;
    quiz: { start: string; none: string; progress: string; think: string; reveal: string; done: string; doneOne: string; mastered: string; finish: string; stop: string; saveError: string; quizThese: string };
    tour: { start: string; pause: string; resume: string; next: string; stop: string; progress: string };
    growth: { open: string; close: string; play: string; pause: string; label: string; at: string; week: string; mastered: string };
    lasso: { start: string; hint: string; selected: string; addTo: string; newCollection: string; namePlaceholder: string; create: string; cancel: string; added: string; error: string };
    voiceFind: string;
    voiceStop: string;
  };

  /** The weekly recap card (2026-11-15). */
  recap: {
    open: string;
    banner: string;
    eyebrow: string;
    title: string;
    range: string;
    newWords: string;
    reviews: string;
    accuracy: string;
    lab: string;
    activeDays: string;
    activeDaysValue: string;
    streak: string;
    footer: string;
    footerOne: string;
    quiet: string;
    lessonLabel: string;
    qrLabel: string;
    qrHint: string;
    milestoneWords: string;
    milestoneStreak: string;
    milestoneBanner: string;
    milestoneShare: string;
    pickWord: string;
    pickWordSearch: string;
    pickWordAuto: string;
    pickWordEmpty: string;
  };

  shareStudio: {
    format: string;
    story: string;
    square: string;
    turnHint: string;
    preparing: string;
    failed: string;
    retry: string;
    previewAlt: string;
    shareImage: string;
    downloadImage: string;
    saveVideo: string;
    recording: string;
    shareVideo: string;
    downloadVideo: string;
    videoUnsupported: string;
  };

  speakPage: {
    eyebrow: string;
    noText: string;
    ready: string;
    playing: string;
    complete: string;
    blocked: string;
    playAgain: string;
    openLab: string;
    backToVocabulary: string;
    badge: string;
  };

  pronunciation: {
    backToVocabulary: string;
    backHome: string;
    title: string;
    subtitle: string;

    cards: {
      howToSayIt: string;
      playWord: string;
      correct: string;
      incorrect: string;
      commonMistake: string;
      showMoreGuidance: string;
      showLessGuidance: string;
      commonTrapSummary: string;
      playbackFailed: string;
    };

    yumi: {
      mouth: string;
      tongue: string;
      airflow: string;
      voice: string;
      demoAriaLabel: string;
      tapToHear: string;
    };

    /**
     * The other readings of a headword (components/pronunciation/OtherReadings).
     * summary: {count}; summaryCharacter: {character}, {count}; play: {example}.
     */
    heteronyms: { summary: string; summaryCharacter: string; show: string; hide: string; usedHere: string; play: string; suggested: string };

    /**
     * The Pronunciation Lab.
     *
     * Chrome only — every string here names a control, a state or a heading.
     * The teaching material itself (what a sound is, how to make it, which
     * words contain it) lives in the language packs under
     * lib/pronunciation/lab/packs, deliberately apart from this: a lesson
     * about Spanish trills is content in one language, and this is the app
     * speaking in whichever language the reader chose.
     */
    lab: {
      backToLab: string;
      learningLabel: string;
      switchLanguageHint: string;

      coach: {
        eyebrow: string;
        calibratedFor: string;
        idle: string;
        demonstrating: string;
        listening: string;
        recording: string;
        analyzing: string;
        correct: string;
        almost: string;
        incorrect: string;
        celebrating: string;
        encouraging: string;
        waiting: string;
        /** A question by ear: what plays is its answer, so she only says to listen. */
        asking: string;
      };
      /**
       * Yumi's articulation timeline (lib/pronunciation/articulationTimeline.ts):
       * what each moment of a word is, where it is made, and what to watch for.
       * position: {current}, {total}.
       */
      timeline: {
        title: string;
        estimated: string;
        empty: string;
        tapHint: string;
        previous: string;
        next: string;
        position: string;
        focus: string;
        legend: { voice: string; silence: string; burst: string; friction: string; pitch: string };
        stages: { closure: string; burst: string; aspiration: string; friction: string; shape: string; glide: string; tap: string; trill: string; glottal: string; pause: string };
        shapes: { vowel: string; nasal: string; lateral: string; approximant: string };
        places: { bilabial: string; labiodental: string; dental: string; alveolar: string; postalveolar: string; retroflex: string; palatal: string; velar: string; uvular: string; glottal: string };
        vowel: { close: string; mid: string; open: string; front: string; central: string; back: string };
        notes: { unaspirated: string; aspirated: string; voicedClosure: string; voiced: string; voiceless: string; geminate: string; longVowel: string; shortVowel: string; reduced: string; rounded: string; spread: string; nasalVowel: string; nasalAir: string; lateral: string; noTouch: string; retroflexTip: string; apical: string; dentalTip: string; uvular: string; glide: string; tapOnce: string; trillRelax: string; glottalStop: string; linked: string; finalStop: string; stressed: string; tone1: string; tone2: string; tone3: string; tone4: string; tone5: string; halfThird: string; sandhi: string };
      };
      /**
       * The Lab's one-spelling-several-readings module (ReadingsModule).
       * correct, incorrect: {example}; result: {correct}, {total}; count: {count}.
       */
      /** The kana and Hangul charts (AlphabetModule, Chi 2026-11-16); the *Card pair is the Lab landing's line. */
      alphabet: { kanaTitle: string; kanaDescription: string; kanaCard: string; hangulTitle: string; hangulDescription: string; hangulCard: string; hint: string; hiragana: string; katakana: string; basic: string; voiced: string; combined: string; consonants: string; vowels: string; syllables: string; basicConsonants: string; tenseConsonants: string; basicVowels: string; compoundVowels: string };
      readings: { title: string; subtitle: string; compare: string; quiz: string; playAll: string; question: string; listenAgain: string; correct: string; incorrect: string; next: string; result: string; again: string; empty: string; count: string };

      modules: {
        sounds: { title: string; description: string };
        listen: { title: string; description: string };
        speak: { title: string; description: string };
        words: { title: string; description: string };
        rhythm: { title: string; description: string };
        review: { title: string; description: string };
        readings: { title: string; description: string };
      };

      today: {
        eyebrow: string;
        title: string;
        minutes: string;
        start: string;
        resume: string;
        completed: string;
        empty: string;
      };

      progress: {
        eyebrow: string;
        title: string;
        sounds: string;
        listening: string;
        speaking: string;
        rhythm: string;
        notEnough: string;
        soundsMastered: string;
      };

      mastery: {
        new: string;
        learning: string;
        improving: string;
        mastered: string;
      };

      weakness: {
        title: string;
        description: string;
        strong: string;
        improving: string;
        needsWork: string;
        empty: string;
        viewAll: string;
        attempts: string;
        attemptsOne: string;
      };

      sounds: {
        title: string;
        subtitle: string;
        all: string;
        empty: string;
        soundCount: string;
        soundCountOne: string;
      };

      detail: {
        articulation: string;
        examples: string;
        minimalPairs: string;
        recordYourself: string;
        nativeSpeed: string;
        slowSpeed: string;
        replay: string;
        tongue: string;
        lips: string;
        jaw: string;
        airflow: string;
        voicing: string;
        resonance: string;
        difficulty: string;
        notFound: string;
      };

      listen: {
        title: string;
        subtitle: string;
        prompt: string;
        playAgain: string;
        next: string;
        finish: string;
        correct: string;
        incorrect: string;
        empty: string;
        roundOf: string;
      };

      speak: {
        title: string;
        subtitle: string;
        listenFirst: string;
        record: string;
        stop: string;
        recording: string;
        analyzing: string;
        retry: string;
        native: string;
        you: string;
        compare: string;
        playNative: string;
        playYours: string;
        overall: string;
        notAnalyzed: string;
        notAnalyzedHint: string;
        privacyCloud: string;
        privacyOnDevice: string;
        heard: string;
        permissionDenied: string;
        permissionHelp: string;
        unsupported: string;
        unsupportedHelp: string;
        noAudio: string;
        failed: string;
        empty: string;
      };

      dimensions: {
        sound: string;
        vowel: string;
        consonant: string;
        consonantLength: string;
        stress: string;
        rhythm: string;
        fluency: string;
        tone: string;
        pitch: string;
        nasal: string;
        liaison: string;
        melody: string;
      };

      words: {
        title: string;
        subtitle: string;
        empty: string;
        emptyHint: string;
        addWords: string;
        practise: string;
        reasonWeak: string;
        reasonDifficult: string;
        reasonNew: string;
        reasonRecent: string;
        drills: string;
      };

      rhythm: {
        title: string;
        subtitle: string;
        rule: string;
        linked: string;
        held: string;
        toneLabel: string;
        empty: string;
      };

      review: {
        title: string;
        subtitle: string;
        due: string;
        nothingDue: string;
        nothingDueHint: string;
        start: string;
      };

      session: {
        stepOf: string;
        skip: string;
        next: string;
        finish: string;
        complete: string;
        completeBody: string;
        backToLab: string;
        resume: string;
        startOver: string;
      };

      states: {
        loading: string;
        error: string;
        errorBody: string;
        retry: string;
        notSaved: string;
        audioUnavailable: string;
      };
    };
  };

  messages: {
    title: string;
    searchPlaceholder: string;
    loadingConversations: string;
    loadingMessages: string;
    today: string;
    yesterday: string;
    inputPlaceholder: string;
    chatFallback: string;
    selectedCount: string;
    selectAll: string;
    startConversationTitle: string;
    startConversationDescription: string;
    deleteSelectedMessage: string;
    deleteSelectedMessages: string;
    deleteDialogMessage: string;
    deleteDialogMessages: string;
    deleteDialogDescription: string;
    closeDeleteConfirmation: string;
    send: string;
    selectMessages: string;
    delete: string;
    deleting: string;
    cancel: string;
    deleteFriend: string;
    english: string;
    traditionalChinese: string;

    youPrefix: string;
    attachmentLabel: string;
    /** A shared news card's labels, in the reader's own language. */
    newsCardEyebrow: string;
    newsCardVocabulary: string;
    /** The inbox and push preview for a card that could not be read. */
    sharedWordCardPreview: string;
    sharedNewsCardPreview: string;
    /** Notifications, written in the recipient's language, not the sender's. */
    push: {
      newMessage: string;
      friendRequest: string;
      friendRequestGeneric: string;
      friendAccepted: string;
      friendAcceptedGeneric: string;
    };
    voiceLabel: string;
    muted: string;
    muteConversation: string;
    unmuteConversation: string;
    /** On a conversation row whose other person is no longer a friend. */
    historyOnlyTag: string;
    typingIndicator: string;
    statusSent: string;
    statusDelivered: string;
    statusRead: string;

    /*
     * The two pages of the messaging architecture, kept apart here the same
     * way they are kept apart on screen. `hub` answers "who do I want to talk
     * to?"; `room` answers "what are we saying to each other?".
     */
    hub: {
      eyebrow: string;
      subtitleFirst: string;
      subtitleSecond: string;
      searchPlaceholder: string;
      searchLabel: string;
      clearSearch: string;

      tabs: {
        recent: string;
        friends: string;
        requests: string;
      };

      resultGroupPeople: string;
      resultGroupConversations: string;
      resultGroupLanguage: string;
      searching: string;

      newConversation: string;
      archived: string;
      archivedTitle: string;
      archivedSubtitle: string;
      archivedEmpty: string;
      archive: string;
      unarchive: string;
      backToMessages: string;

      emptyFriendsTitle: string;
      emptyFriendsDescription: string;
      emptyRequests: string;
      noResultsTitle: string;
      noResultsDescription: string;

      phraseSignal: string;
      phraseSignalPlural: string;
      unreadLabel: string;
      neverMessaged: string;
    };

    /*
     * Yumi's language layer. Kept apart from `room` because it is a distinct
     * subject — what a message meant, and how to answer it — rather than more
     * chrome for the conversation screen.
     */
    decode: {
      label: string;
      whyThis: string;
      whyThisBody: string;
      close: string;
      open: string;
      reading: string;
      /** Over the whole message in the reader's language. */
      meaning: string;
      failed: string;
      /** The allowance is spent; {time} is a weekday and a time ("Wed 3:00 PM"). */
      resting: string;
      /** Said once, before the first message is read (lib/messages/askFirst.ts). */
      askFirst: {
        title: string;
        body: string;
        caution: string;
        agree: string;
        notNow: string;
      };
      tone: string;
      toneUncertain: string;
      tones: {
        /** One per key in TONE_KEYS (lib/messages/decode.ts). */
        casual: string;
        friendly: string;
        warm: string;
        playful: string;
        teasing: string;
        excited: string;
        grateful: string;
        apologetic: string;
        polite: string;
        formal: string;
        serious: string;
        annoyed: string;
        worried: string;
        sad: string;
        sarcastic: string;
      };
      types: {
        expression: string;
        abbreviation: string;
        phrase: string;
        slang: string;
        idiom: string;
      };
      listen: string;
      savePhrase: string;
      savedPhrase: string;
      saveFailed: string;
      replyCoach: string;
    };

    coach: {
      title: string;
      subtitle: string;
      drafting: string;
      failed: string;
      retry: string;
      close: string;
      insert: string;
      inserted: string;
      ownership: string;
      directions: {
        friendly: string;
        casual: string;
        natural: string;
      };
    };

    room: {
      back: string;
      connectionConnected: string;
      connectionConnecting: string;
      connectionOffline: string;
      privateLabel: string;
      privateHint: string;
      privateNote: string;
      newMessages: string;
      loadOlder: string;
      historyOnly: string;
      jumpToLatest: string;
      options: string;
      closeOptions: string;
      addPhoto: string;
      sendMessage: string;
      unknownParticipant: string;
      notLoggedIn: string;
      sendFailed: string;
    };

    errors: {
      loadConversations: string;
      removeFriend: string;
      deleteSelected: string;
      shareWord: string;
      openConversation: string;
      saveWord: string;
      updateConversation: string;
      conversationNotFound: string;
    };
  };
  friends: {
    /** Reporting and blocking a person (components/friends/PersonSafety.tsx; Chi, 2026-12-21). {name} in most; unblockFirst: {exchangeId}. */
    safety: {
      open: string;
      title: string;
      description: string;
      report: string;
      reportDescription: string;
      block: string;
      blockDescription: string;
      confirm: string;
      doBlock: string;
      blocking: string;
      blocked: string;
      failed: string;
      listTitle: string;
      listDescription: string;
      unblock: string;
      unblocked: string;
      unblockFirst: string;
      cancel: string;
    };
    backHome: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    loginRequired: string;
    deleteFriend: string;

    add: {
      title: string;
      exchangeId: string;
      scanQr: string;
      fieldLabel: string;
      placeholder: string;
      sendRequest: string;
      sending: string;
    };

    scanner: {
      title: string;
      description: string;
      start: string;
      stop: string;
      scanning: string;
    };

    profileQr: {
      eyebrow: string;
      title: string;
      description: string;
      imageAlt: string;
      loading: string;
    };

    incoming: {
      title: string;
      empty: string;
      accept: string;
      decline: string;
      responding: string;
    };

    outgoing: {
      title: string;
      empty: string;
      cancel: string;
    };

    list: {
      title: string;
      loading: string;
      emptyTitle: string;
      emptyDescription: string;
    };

    banners: {
      enterExchangeId: string;
      invitePrefilled: string;
      profileNotFound: string;
      ownExchangeId: string;
      alreadyFriends: string;
      alreadyPending: string;
      requestSent: string;
      sendFailed: string;
      respondFailed: string;
      loadFailed: string;
      removeFriendFailed: string;
    };

    errors: {
      invalidQr: string;
      secureContext: string;
      unsupportedCamera: string;
      cameraPermissionDenied: string;
      noCamera: string;
      cameraInUse: string;
      cameraUnavailable: string;
    };
  };

  vocabulary: {
    selection: {
      addWord: string;
      addedWord: string;
      sendToPartner: string;
      saveFailed: string;
      alreadySaved: string;
      sendFailed: string;
    };
    hero: {
      vocabulary: string;
      todayProgress: string;
      completion: string;
      dailyTargetCompleted: string;
      wordRemaining: string;
      wordsRemaining: string;
      dueToday: string;
      retention: string;
      accuracy: string;
      weakWords: string;
      totalWords: string;
      learning: string;
      mastered: string;
      today: string;
      startReview: string;
      library: string;
      collections: string;
    };

    dashboard: {
      eyebrow: string;
      title: string;
    };

    mascot: {
      greetingDefault: string;
      greetingWaiting: string;
      moodStatus: {
        hungry: string;
        curious: string;
        happy: string;
        excited: string;
        proud: string;
        missingYou: string;
        confused: string;
      };
      moodShort: {
        hungry: string;
        curious: string;
        happy: string;
        excited: string;
        proud: string;
        missingYou: string;
        confused: string;
      };
      summaryWordSingular: string;
      summaryWordPlural: string;
      summaryCookieSingular: string;
      summaryCookiePlural: string;
      summaryStreak: string;
      summaryStreakOne: string;
      cookieTrayEmpty: string;
      /** Nothing is due: no capsules (Standard) or cores (Cosmic) until a word comes back. */
      trayAllFed: string;
      reviewNeedsWord: string;
      cookieTrayHint: string;
      cookieTrayMore: string;
      feedAriaLabel: string;
      /* Cosmic Mode only — the same cookies, addressed as Learning Cores. */
      coreTrayEmpty: string;
      coreTrayHint: string;
      coreTrayShowLess: string;
      coreTrayShowAllAriaLabel: string;
      coreNewBadge: string;
      coreAriaLabel: string;
      coreState: {
        new: string;
        learning: string;
        due: string;
        mastered: string;
      };
      cookieTypeLetter: string;
      cookieTypeZhuyin: string;
      feedingAnticipating: string;
      feedingEating: string;
      feedingSwallowing: string;
      feedingSatisfied: string;
      openActionsAriaLabel: string;
      closeActionsAriaLabel: string;
      actionMenuAriaLabel: string;
      menuPrompt: string;
      reviewActionLabel: string;
      addWordActionLabel: string;
      cameraActionLabel: string;
      /*
       * The Command Halo names each capability twice: a one-word name for the
       * node, and a short line saying what it does. The longer *ActionLabel
       * above stays the accessible name — a screen reader wants "Start
       * review", not "Practice".
       */
      haloReviewName: string;
      haloReviewBlurb: string;
      haloAddName: string;
      haloAddBlurb: string;
      haloCameraName: string;
      haloCameraBlurb: string;
      haloSpeakName: string;
      haloSpeakBlurb: string;
      haloCollectName: string;
      haloCollectBlurb: string;
      speakActionLabel: string;
      collectActionLabel: string;
    };

    lookup: {
      unsavedTitle: string;
      noMatchingTitle: string;
      unsavedDescription: string;
      noMatchingDescription: string;
      lookUpWord: string;
      shareWithFriend: string;
    };

    collections: {
      title: string;
      description: string;
      backToVocabulary: string;
      createCollection: string;
      createCollectionAria: string;
      loadingError: string;
      createError: string;
      toggleError: string;
      emptyTitle: string;
      emptyDescription: string;
      listAriaLabel: string;
      newCollection: string;
      close: string;
      emojiLabel: string;
      namePlaceholder: string;
      creating: string;
      create: string;
      noCollectionsYet: string;
      word: string;
      words: string;
      examples: {
        home: string;
      };

      detail: {
        fallbackTitle: string;
        backToCollections: string;
        loadingError: string;
        loading: string;
        removeError: string;
        emptyTitle: string;
        emptyDescription: string;
        browseVocabulary: string;
        removeWordAriaLabel: string;
        word: string;
        words: string;
        /** The whole line, so each language orders it: {count} and {word} (the word or words). */
        countLine: string;
      };
    };

    detail: {
      vocabulary: string;
      backToVocabulary: string;
      translation: string;
      example: string;

      accuracy: string;
      reviews: string;
      nextReview: string;

      levels: {
        new: string;
        learning: string;
        familiar: string;
        strong: string;
        mastered: string;
      };

      partOfSpeech: {
        noun: string;
        verb: string;
        adjective: string;
        adverb: string;
        pronoun: string;
        preposition: string;
        conjunction: string;
        interjection: string;
        phrase: string;
        other: string;
      };

      closeDetailsAriaLabel: string;
      expandDetailsAriaLabel: string;
      collapseDetailsAriaLabel: string;
      openFullDetailsAriaLabel: string;
      editWordAriaLabel: string;
      closeAriaLabel: string;
      learningStatusLabel: string;
      addedLabel: string;
      confidenceLabel: string;
      confidenceHigh: string;
      confidenceMedium: string;
      confidenceLow: string;
      addToCollectionsAriaLabel: string;
      sendToFriendAriaLabel: string;
      shareWordAriaLabel: string;
      deleteWordAriaLabel: string;
      listenAriaLabel: string;
      copyWordAriaLabel: string;
      copiedAriaLabel: string;
      dialogLabel: string;
      deleteConfirm: string;
      updateError: string;
      deleteError: string;
      libraryLoadError: string;
      markAsMastered: string;
      markAsLearning: string;

      reviewPanel: {
        title: string;
        description: string;
        again: string;
        hard: string;
        good: string;
        easy: string;
      };

      reviewDetails: {
        title: string;
        lastReviewed: string;
        never: string;
        day: string;
        days: string;
      };

      edit: {
        title: string;
        subtitle: string;
        wordPlaceholder: string;
        translationPlaceholder: string;
        exampleLabel: string;
        examplePlaceholder: string;
        close: string;
        cancel: string;
        save: string;
        saving: string;
        required: string;
        saveFailed: string;
      };

      actions: {
        edit: string;
        share: string;
        copied: string;
      };

      page: {
        loadError: string;
      };
    };

    /*
     * The vocabulary language axis, as it appears on screen.
     *
     * Separate from every other language string in this dictionary because it
     * is about a *different* axis: these name the language a saved word is
     * in, which has nothing to do with the language this dictionary is
     * written in. A Chinese interface says 「法文」 above a card that still
     * reads "tondre".
     */
    language: {
      title: string;
      allLanguages: string;
      /** The same, short enough for the search row at a large text size. */
      filterAriaLabel: string;
      badgeAriaLabel: string;
      emptyTitle: string;
      emptyDescription: string;
      change: string;
      changeTitle: string;
      changeDescription: string;
      changeAriaLabel: string;
      unclear: string;
      savedAs: string;
      close: string;
    };

    search: {
      vocabulary: string;
      yourWords: string;
      addWord: string;

      saved: string;
      learning: string;
      mastered: string;

      searchPlaceholder: string;
      searchAriaLabel: string;
      clearSearch: string;
      cancel: string;
      clear: string;
      noMatchingWords: string;
      loadingVocabulary: string;
      firstWordTitle: string;
      firstWordDescription: string;
      firstWordEyebrow: string;
      firstWordHeading: string;
      firstWordBody: string;
      firstWordSearch: string;
      firstWordCamera: string;
      firstWordTry: string;
      firstWordTryAriaLabel: string;
      tidy: string;
      show: string;
      view: string;
      viewList: string;
      viewCards: string;
      statuses: {
        all: string;
        new: string;
        learning: string;
        mastered: string;
      };

      word: string;
      words: string;

      sort: string;
      lookupToolbarAriaLabel: string;
      voiceSearch: string;
      voiceListening: string;
      closeSortMenu: string;

      sortOptions: {
        new: string;
        old: string;
        alphabetical: string;
        reverseAlphabetical: string;
        recentlyReviewed: string;
        leastReviewed: string;
      };

    };
  };

  review: {
    backHome: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    today: string;
    cardsReady: string;
    /** The same label when exactly one card is ready. */
    cardReady: string;
    /** The due words named on the slab: their list's name, and "+{count} more" after the first few. */
    dueWordsLabel: string;
    moreWords: string;
    introLineOne: string;
    /** What today's cards are: "{review}" and "{fresh}". */
    plan: string;
    /** New words kept for another day: "{count}", and "{perDay}" come out. */
    newWaiting: string;
    /** Beside a key that starts more than one round: "{count}". */
    roundSize: string;
    startReview: string;
    emptyTitle: string;
    emptyDescription: string;
    freePractice: string;
    freePracticeDescription: string;
    practiceAllWords: string;
    queueData: string;
    ready: string;
    loadError: string;
    sessionEyebrow: string;
    sessionTitle: string;
    remaining: string;
    vocabulary: string;
    revealAnswer: string;
    saving: string;
    saveError: string;
    completeTitle: string;
    completeDescription: string;
    completedReviews: string;
    completedReviewsOne: string;
    /* What reviewing pays (Chi, 2026-12-28: 每答一個字都有能量，忘記也有 · 做完整輪再加碼). */
    pays: string;
    earnedWordsOne: string;
    earnedWordsOther: string;
    earnedRound: string;
    earnedFull: string;
    earnedAlready: string;
    petGrewOne: string;
    petGrewOther: string;
    backToVocabulary: string;
    backToHome: string;
    backToSettings: string;
    backToWordYumi: string;
    /** A review of one collection or kind (lib/review/scope.ts). */
    scope: {
      title: string;
      count: string;
      countOne: string;
      start: string;
      gone: string;
      empty: string;
    };
    /** Over a round's keys while there is no signal. */
    keptOnPhone: string;
    /** The ways a card asks its word (components/review/ways). */
    ways: {
      label: string;
      names: { flip: string; listen: string; spell: string; blank: string };
      ask: { listen: string; spell: string; blank: string };
      show: string;
      hear: string;
      gap: string;
      /** {letters}: the word so far, an underscore for each empty place. */
      places: string;
      letters: string;
      /** {letter} */
      takeBack: string;
      suggested: string;
      result: { first: string; later: string; wrong: string; shown: string };
      instead: { fewWords: string; noVoice: string; noExample: string; tooLong: string };
    };
    /** On its last screen, while answers wait to be sent. */
    keptUntilSignalOne: string;
    keptUntilSignal: string;
    /** The question the four grades answer, for a screen reader. */
    gradesLabel: string;
    /** On each grade's key: how soon the word comes back, "{count}" (lib/review/schedule.ts). */
    comesBack: {
      minutes: string;
      day: string;
      days: string;
      month: string;
      months: string;
      year: string;
      years: string;
    };
    grades: {
      again: {
        label: string;
        description: string;
      };
      hard: {
        label: string;
        description: string;
      };
      good: {
        label: string;
        description: string;
      };
      easy: {
        label: string;
        description: string;
      };
    };
  };
  /** Sorting words never asked: known, to learn, or for later (Chi, 2026-12-31: 快速分類). */
  /** Today's short story (components/story). used, door, words, done: {count}. show: {language}. counts: {grade}. saving: {done}, {count}. */
  story: {
    title: string;
    used: string;
    usedOne: string;
    door: string;
    doorReady: string;
    doorRead: string;
    writing: string;
    play: string;
    show: string;
    hide: string;
    lookUp: string;
    counts: string;
    finish: string;
    words: string;
    wordsOne: string;
    saving: string;
    saveFailed: string;
    done: string;
    doneOne: string;
    doneAgain: string;
    none: { words: string; limit: string; busy: string; offline: string };
  };

  quickSort: {
    title: string;
    /** On the way in, "{count}" words never asked. */
    intro: string;
    /** How to sort, until the first card has been. */
    hint: string;
    /** The three keys: what the word is, and what becomes of it. */
    choices: {
      learn: { label: string; then: string };
      later: { label: string; then: string };
      known: { label: string; then: string };
    };
    /** The progress bar's name. */
    progress: string;
    undo: string;
    /** For a screen reader, after a card: "{choice}" and the next "{word}". */
    next: string;
    saveError: string;
    doneTitle: string;
    /** What happens now, "{perDay}" new words a day. */
    done: string;
    nothingTitle: string;
    nothing: string;
    /** Once more through the "{count}" put aside. */
    asideAgain: string;
    /** "{count}" left in other languages, when one was being sorted. */
    otherLanguages: string;
    backToReview: string;
    /** On a sorted word's own card: back among those to sort. */
    putBack: string;
  };

  /**
   * A letter capsule at Yumi's mouth: she asks the word before she eats it
   * (components/pet/CapsuleQuestion.tsx; Chi, 2026-12-30: 餵食就是複習).
   */
  capsules: {
    /** The card's name, for a screen reader. */
    title: string;
    /** Under the word, while its meaning is not shown. */
    think: string;
    reveal: string;
    /** The two keys under the meaning, and what they are together. */
    answers: string;
    forgot: string;
    remembered: string;
    /** On one that rests after being forgotten. "{when}" is review.comesBack's: "in 8 min". */
    resting: string;
    /** To the word's own page. */
    openWord: string;
    /** The answer was refused: what became of the capsule. */
    notSaved: string;
  };

  /*
   * The Menu Translator. The deck's camera node stopped being "a camera" and
   * became the one thing worth pointing a camera at that this app can do
   * better than the phone's own: reading a menu you cannot read.
   */
  scanner: {
    back: string;

    menu: {
      title: string;
      cameraHint: string;
      detected: string;
      capture: string;
      close: string;
      torchOn: string;
      torchOff: string;
      gallery: string;
      importFailed: string;
      targetLanguage: string;
      cameraPermissionDenied: string;
      cameraUnavailable: string;

      qualityTitle: string;
      qualityBody: string;
      retake: string;
      continueAnyway: string;

      phaseReading: string;
      phaseUnderstanding: string;
      phaseTranslating: string;
      phaseFinishing: string;
      processingHint: string;
      cancel: string;

      modeRebuilt: string;
      modeTranslated: string;
      modeOriginal: string;
      modeList: string;
      viewMode: string;

      itemCount: string;
      itemCountOne: string;
      sourceLanguage: string;
      unknownLanguage: string;
      partialTitle: string;
      partialBody: string;
      rebuildUnavailable: string;
      lowConfidence: string;
      noPrice: string;
      untitledSection: string;

      notMenuTitle: string;
      notMenuBody: string;
      emptyTitle: string;
      emptyBody: string;
      errorTitle: string;
      tryAgain: string;
      scanAnother: string;
      /** Google's AI unavailable: {minutes} until it is likely back. */
      googleDown: string;
      /** The day's free Google allowance is spent: back at {time}. */
      googleQuota: string;
      timeoutBody: string;
      busyBody: string;
      dailyLimitBody: string;
      offlineBody: string;

      zoomIn: string;
      zoomOut: string;
      zoomLevel: string;
      overlayHint: string;

      originalLabel: string;
      priceLabel: string;
      cuisineLabel: string;
      cuisines: {
        /** One per key in CUISINE_KEYS (lib/scanner/menuTypes.ts). */
        japanese: string;
        chinese: string;
        taiwanese: string;
        korean: string;
        thai: string;
        vietnamese: string;
        indian: string;
        italian: string;
        french: string;
        spanish: string;
        mexican: string;
        american: string;
        mediterranean: string;
        middleEastern: string;
        cafe: string;
        bakery: string;
        seafood: string;
        vegetarian: string;
        fusion: string;
      };
      listen: string;
      listening: string;
      saveWord: string;
      saving: string;
      saved: string;
      saveFailed: string;
      share: string;
      shareLoginRequired: string;
      friendsError: string;
      confidenceNote: string;
      askRestaurant: string;
    };
  };

  /** Report a problem (components/reports/ReportProblem.tsx, /reports; Chi, 2026-11-16). ownerRowDescription: {count}. */
  /** In place of a used-up allowance where the AI may not be offered (lib/ai/region.ts; Chi, 2026-12-21). */
  aiRegion: {
    title: string;
    detail: string;
  };

  reports: {
    /** The owner's pages of /reports (Chi, 2026-12-21; backups 2026-12-29). crashTimes, numbersDays: {count}. crashFirstSeen: {date}. numbersOutOf: {count} and {total}. */
    tabs: { label: string; reports: string; crashes: string; numbers: string; backup: string };
    /** What the owner is told when something is wrong, on the notice and above the tabs (lib/owner/matters.ts; Chi, 2026-12-29). news, report, crash, devices: {count}. noDevice: {settings}. */
    watch: {
      title: string;
      fine: string;
      backup: string;
      uncopied: string;
      fell: string;
      reminders: string;
      news: string;
      reportOne: string;
      reportOther: string;
      crashOne: string;
      crashOther: string;
      devicesOne: string;
      devicesOther: string;
      noDevice: string;
    };
    crashesSubtitle: string;
    crashesEmpty: string;
    crashTimes: string;
    crashFirstSeen: string;
    numbersSubtitle: string;
    numbersDays: string;
    numbersBefore: string;
    numbersAfter: string;
    numbersLanguages: string;
    numbersNote: string;
    numbersOutOf: string;
    /** Visits by the place they came from (lib/analytics/source.ts; Chi, 2026-12-29). numbersSource: {visits} and {signIns}. Names not here are the same in every language. */
    numbersSources: string;
    numbersSource: string;
    numbersSourcesNote: string;
    sources: { search: string; ai: string; friend: string; other: string; direct: string };
    steps: { landing_view: string; trial_kept: string; egg_opened: string; pet_fed: string; pet_evolved: string; start_pressed: string; login_view: string; google_pressed: string };
    accounts: { created: string; onboarded: string; keptWord: string; cameBack: string; stayedWeek: string };
    backupSubtitle: string;
    /** components/reports/BackupPanel.tsx. storeSays: {reason}. fileText: {date} and {key}. last: {date}. night: {rows}, {files} and {size}. lost: {count}. tryGood: {date}, {tables} and {rows}. */
    backup: {
      storeTitle: string;
      storeSteps: string[];
      storeAgain: string;
      storeSays: string;
      keyTitle: string;
      keyBody: string;
      renewBody: string;
      keyMake: string;
      keyShown: string;
      keySave: string;
      keyCopy: string;
      keyCopied: string;
      keyKept: string;
      keyUse: string;
      keyDone: string;
      fileText: string;
      nightsTitle: string;
      last: string;
      none: string;
      night: string;
      fell: string;
      lost: string;
      now: string;
      working: string;
      nowDone: string;
      nowMore: string;
      renew: string;
      renewStop: string;
      tryTitle: string;
      tryBody: string;
      tryField: string;
      tryFile: string;
      tryKey: string;
      trying: string;
      tryNoKey: string;
      tryWrong: string;
      tryBroken: string;
      tryGood: string;
      failed: string;
    };
    button: string;
    title: string;
    description: string;
    quotedLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    /** Asked instead when it is a person that is reported. */
    personLabel: string;
    personPlaceholder: string;
    send: string;
    sending: string;
    sent: string;
    failed: string;
    limited: string;
    reviewTitle: string;
    reviewSubtitle: string;
    reviewEmpty: string;
    resolve: string;
    ownerRow: string;
    ownerRowDescription: string;
    surfaces: { word: string; news: string; game: string; lab: string; device: string; person: string };
  };

  /** What brings a reader back (2026-12-21): the reminder with their own word, the invitation to turn it on, the welcome after days away, the first seven days. */
  stay: {
    /** Whoever was met on the landing page is in the first egg (components/foundation/TrialWordCarry.tsx). */
    petTitle: string;
    petOne: string;
    petOther: string;
    pushWordTitle: string;
    pushWordBody: string;
    inviteTitle: string;
    inviteLine: string;
    inviteYes: string;
    inviteNo: string;
    inviteAsking: string;
    inviteDone: string;
    inviteDoneLine: string;
    inviteBlocked: string;
    inviteFailed: string;
    inviteHomeLine: string;
    inviteHomeKey: string;
    welcomeTitle: string;
    welcomeOne: string;
    welcomeOther: string;
    welcomeKey: string;
    enough: string;
    restOne: string;
    restOther: string;
    /** The first seven days with Yumi: one small thing a day, a gift at the end. */
    journey: {
      title: string;
      intro: string;
      day: string;
      today: string;
      doneTitle: string;
      doneLine: string;
      lastTitle: string;
      lastLine: string;
      openGift: string;
      openFailed: string;
      giftTitle: string;
      giftSeal: string;
      rowTitle: string;
      rowDescription: string;
      rowGift: string;
      stepDone: string;
      stepTomorrow: string;
      stepLater: string;
      go: string;
      steps: Record<"save" | "review" | "news" | "game" | "egg" | "note" | "feed", { title: string; line: string }>;
    };
  };

  settings: {
    /** Taking words and notes away as files (components/settings/ExportSheet.tsx; Chi, 2026-12-21). rowTitle is quoted in the privacy policy. */
    exportWords: {
      rowTitle: string;
      rowDescription: string;
      description: string;
      words: string;
      wordsDetail: string;
      anki: string;
      ankiDetail: string;
      notes: string;
      notesDetail: string;
      making: string;
      ready: string;
      save: string;
      noWords: string;
      noNotes: string;
      failed: string;
      wordColumns: import("@/lib/export/files").WordColumns;
      noteColumns: import("@/lib/export/files").NoteColumns;
    };
    title: string;

    /*
     * The six groups the Settings page is built from. Rendered as small
     * uppercase labels above each surface, so they are stored in natural
     * case and uppercased in CSS — Chinese has no uppercase to apply.
     */
    sections: {
      learning: string;
      yumi: string;
      app: string;
      devices: string;
      help: string;
      account: string;
    };

    search: {
      open: string;
      placeholder: string;
      cancel: string;
      resultsLabel: string;
      empty: string;
      hint: string;
    };

    devices: {
      rowTitle: string;
      rowDescription: string;
      connectedCount: string;
      notConnected: string;
      pageTitle: string;
      pageDescription: string;
      back: string;
    };

    help: {
      rowTitle: string;
      rowDescription: string;
      pageTitle: string;
      back: string;
    };

    profile: {
      pageTitle: string;
      loading: string;
      languageLearner: string;
      accountFallback: string;
      changePhoto: string;
      addPhoto: string;
      removePhoto: string;
      profile: string;
      yourName: string;
      namePlaceholder: string;
      exchangeId: string;
      exchangeIdDescription: string;
      exchangeIdPlaceholder: string;
      nativeLanguage: string;
      learningLanguage: string;
      nativeLanguageDescription: string;
      learningLanguageDescription: string;
      saveChanges: string;
      saving: string;
      logout: string;
      logoutDescription: string;
      logoutConfirm: string;
      deleteAccount: string;
      deleteAccountDescription: string;
      deleteAccountWarning: string;
      deleteAccountKept: string;
      deleteAccountUnderstood: string;
      deleteAccountAction: string;
      deleteAccountDone: string;
      deleteAccountError: string;
      photoImageError: string;
      photoSizeError: string;
      photoUpdated: string;
      photoUploadError: string;
      loginRequired: string;
      photoRemoved: string;
      photoRemoveError: string;
      profileUpdated: string;
      profileUpdateError: string;
      languagesMustDifferError: string;
      cropTitle: string;
      cropDescription: string;
      cropViewportLabel: string;
      cropZoom: string;
      cropConfirm: string;
      cropSaving: string;
      cropCancel: string;
      cropError: string;
      editProfile: string;
      copied: string;
      checkingAvailability: string;
      idAvailable: string;
      idTaken: string;
      idCheckError: string;
      loadError: string;
    };

    dailyGoal: {
      rowTitle: string;
      rowDescription: string;
      sheetTitle: string;
      sheetDescription: string;
      wordsLabel: string;

      options: {
        three: string;
        five: string;
        ten: string;
        twenty: string;
        thirtyThree: string;
      };
      heavyNote: string;
    };

    appLanguage: {
      rowTitle: string;
      rowDescription: string;
      sheetTitle: string;
      sheetDescription: string;
      loadError: string;
      /**
       * One line per interface language, keyed by the language itself.
       *
       * A Record rather than englishDescription / spanishDescription / … so
       * the compiler asks for the new one when a language ships. The picker
       * used to fall through an if-chain to the English description, which
       * meant a new language silently described itself as English.
       */
      descriptions: Record<TranslationLanguage, string>;
    };

    /*
     * Yumi's own reminder push. Lived inline in the component until the
     * reminder became an inline switch and its diagnostics moved into the
     * Notifications sheet — two components, so one dictionary.
     */
    yumiReminders: {
      rowTitle: string;
      rowDescription: string;
      loadError: string;
      saveError: string;
      timezoneLabel: string;
      testTitle: string;
      testDescription: string;
      test: string;
      testing: string;
      testSent: string;
      testError: string;

      /*
       * The push itself, not the screen that configures it.
       *
       * Here rather than beside the sender because it is copy a reader sees,
       * and every other line Yumi speaks is in these dictionaries. It was
       * hardcoded in two API routes as one bilingual Chinese-and-English
       * string, so a reader whose interface is Spanish and who is learning
       * Italian was reminded in neither.
       */
      pushTitle: string;
      pushBody: string;
      /** The last one to someone who has stayed away (lib/push/reminderRhythm.ts): it says it is. */
      lastPushTitle: string;
      lastPushBody: string;
    };

    interfaceMode: {
      enterCosmic: string;
      returnStandard: string;
      rowTitle: string;
      rowDescription: string;
      // The full names are the accessible names of the two segments; the
      // short ones are what fits inside them.
      standardTitle: string;
      standardShort: string;
      cosmicTitle: string;
      cosmicShort: string;
      sharedDataNote: string;
    };

    scriptableWidget: {
      rowTitle: string;
      rowDescription: string;
      statusReady: string;
      statusNotConfigured: string;
      statusRevoked: string;
      statusLoading: string;
      statusUnavailable: string;
      sheetTitle: string;
      sheetDescription: string;
      activeTitle: string;
      activeDescription: string;
      emptyTitle: string;
      emptyDescription: string;
      revokedTitle: string;
      revokedDescription: string;
      unavailableTitle: string;
      unavailableDescription: string;
      tokenPrefixLabel: string;
      createdLabel: string;
      lastUsedLabel: string;
      neverUsed: string;
      notAvailable: string;
      oneTimeTitle: string;
      oneTimeDescription: string;
      generate: string;
      generating: string;
      generateSuccess: string;
      rotate: string;
      rotating: string;
      rotateConfirmTitle: string;
      rotateConfirmDescription: string;
      confirmRotate: string;
      revoke: string;
      revoking: string;
      revokeSuccess: string;
      revokeConfirmTitle: string;
      revokeConfirmDescription: string;
      confirmRevoke: string;
      refresh: string;
      close: string;
      copy: string;
      copied: string;
      cancel: string;
      authenticationError: string;
      loadError: string;
      actionError: string;
      copyError: string;
    };

    pocketKeys: {
      rowTitle: string;

      rowDescription: string;

      none: string;

      count: string;

      sheetTitle: string;

      intro: string;

      created: string;

      lastUsed: string;

      neverUsed: string;

      revoke: string;

      revoking: string;

      failed: string;

      empty: string;

      revokeNote: string;

    };

    iphoneWidget: {
      rowTitle: string;
      rowDescription: string;
      statusNative: string;
      sheetTitle: string;
      sheetDescription: string;
      nativeTitle: string;
      nativeDescription: string;
      addTitle: string;
      stepOne: string;
      stepTwo: string;
      stepThree: string;
      stepFour: string;
      behaviorTitle: string;
      behaviorDescription: string;
      openAppNote: string;
      done: string;
    };

    webPush: {
      rowTitle: string;
      rowDescription: string;
      sheetTitle: string;
      sheetDescription: string;
      statusOn: string;
      statusOff: string;
      statusLoading: string;
      statusNeedsHomeScreen: string;
      statusUnsupported: string;
      statusBlocked: string;
      statusUnavailable: string;
      enabledTitle: string;
      enabledDescription: string;
      disabledTitle: string;
      disabledDescription: string;
      needsHomeScreenTitle: string;
      needsHomeScreenDescription: string;
      unsupportedTitle: string;
      unsupportedDescription: string;
      blockedTitle: string;
      blockedDescription: string;
      unavailableTitle: string;
      unavailableDescription: string;
      enable: string;
      enabling: string;
      disable: string;
      disabling: string;
      authenticationError: string;
      permissionDismissedError: string;
      subscriptionError: string;
      unsubscribeError: string;
      statusError: string;
      sendTest: string;
      testBody: string;
      testing: string;
      testDescription: string;
      testSuccess: string;
      testAuthenticationError: string;
      testNoSubscriptionError: string;
      testExpiredError: string;
      testDeliveryError: string;
      testNetworkError: string;
    };

    /*
     * The three sizes are chosen on the row itself now, by a control that
     * shows each size at its own size — so the labels survive as the
     * accessible names of the segments, and the sheet's prose does not.
     */
    /** The interface's sounds switch (lib/sound/interfaceSounds.ts). */
    interfaceSounds: {
      rowTitle: string;
      rowDescription: string;
      on: string;
      off: string;
    };
    /** Whether the home answers the phone's tilt and shake (lib/home/deviceMotion.ts). */
    homeMotion: {
      rowTitle: string;
      rowDescription: string;
      on: string;
      off: string;
      permissionDenied: string;
      unavailable: string;
    };
    /** Settings › Microphone: its state, and the check-up (Chi, 2026-11-27). */
    microphone: {
      rowTitle: string;
      rowDescription: string;
      status: { granted: string; denied: string; prompt: string; unknown: string };
      checkTitle: string;
      checkIntro: string;
      start: string;
      again: string;
      speakNow: string;
      listening: string;
      steps: { permission: string; level: string; hearing: string };
      permissionOk: string;
      levelOk: string;
      levelLow: string;
      hearingOk: string;
      hearingNone: string;
      hearingLimit: string;
      hearingOffline: string;
      allGood: string;
      howTo: string;
      /** The browser's own words for a refusal, and sending them to the owner (/reports). */
      diagnosticTitle: string;
      diagnosticHint: string;
      send: string;
      sending: string;
      sent: string;
      sendFailed: string;
      retriedNote: string;
    };
    /**
     * Shown only to the app's owner, when the Guardian refuses the news's key
     * and the news reads its public feeds instead (2026-11-15).
     */
    newsSource: {
      rowTitle: string;
      refused: string;
      missing: string;
      fix: string;
    };

    fontSize: {
      rowTitle: string;
      rowDescription: string;

      options: {
        small: { label: string };
        medium: { label: string };
        large: { label: string };
      };
    };

    /** Which readings show with words (lib/preferences/readingDisplay.ts; Chi, 2026-11-16). */
    readingDisplay: {
      rowTitle: string;
      rowDescription: string;
      sheetTitle: string;
      sheetDescription: string;
      furigana: string;
      always: string;
      cards: string;
      off: string;
      on: string;
      romaji: string;
      romanization: string;
      ipa: string;
      zhuyin: string;
      pinyin: string;
      swapToIpa: string;
      swapToRomanization: string;
      /** The kanji bridge's labels (lib/kanjiBridge.ts): a Korean word's hanja, a Japanese word in Traditional forms. */
      hanja: string;
      traditionalForms: string;
    };

    pronunciation: {
      rowTitle: string;
      rowDescription: string;
      sheetTitle: string;
      sheetDescription: string;
      readingSpeed: string;
      readingSpeedDescription: string;
      readingSpeedAriaLabel: string;
      slower: string;
      faster: string;
      voice: string;
      voiceDescription: string;
      female: string;
      male: string;
      genderUnavailable: string;
      voicesOnDevice: string;
      voicesOnDeviceDescription: string;
      voiceAutomatic: string;
      noVoicesInstalled: string;
      testVoice: string;
    };
  };
  /** The Yumi shop (/shop): energy cookies, try-on and the wardrobe. */
  shop: {
    title: string;
    goBack: string;
    cookiesOne: string;
    cookiesOther: string;
    howEarned: string;
    /** The Mythic Vault: 33 limited pieces, only from Wordvault's premium chest. */
    vault: {
      title: string;
      note: string;
      /** {count} owned of {total}. */
      collected: string;
      locked: string;
      /** Said when a locked piece is tapped: where it is found. */
      hint: string;
      limited: string;
    };
    /** Starwoven Relics (Yumi Starweaver, 2026-11-10): the third shelf of
        limited pieces, apart from the 333 and the vault. */
    relics: {
      title: string;
      note: string;
      /** {count} owned of {total}. */
      collected: string;
      /** A relic not yet found: its seal number, {seal}, never its name. */
      seal: string;
      /** Said when a sealed relic is tapped: how one is found. */
      hint: string;
      limited: string;
      /** The shelf's way to the game. */
      play: string;
    };
    /** Nightscale (Hangyumi, 2026-11-11): the fourth shelf of limited
        pieces, unlocked by every third word won. A tribute in symbols only:
        no line here may name a person, a team or a brand. */
    nightscale: {
      title: string;
      note: string;
      /** One line that names nobody (Chi, 2026-11-11). */
      dedication: string;
      /** {count} unlocked of {total}. */
      collected: string;
      /** A piece not yet unlocked: its number, {seal}, never its name. */
      seal: string;
      /** Said when a sealed piece is tapped: how one is unlocked. */
      hint: string;
      limited: string;
      /** The shelf's way to the game. */
      play: string;
    };
    stage: string;
    hint: string;
    views: string;
    front: string;
    side: string;
    backView: string;
    resetView: string;
    zoomIn: string;
    zoomOut: string;
    stageUnavailable: string;
    tryingOn: string;
    wearing: string;
    ownedBadge: string;
    emptyOwned: string;
    empty: string;
    resetOutfit: string;
    buy: string;
    putOn: string;
    wearingNow: string;
    shortOne: string;
    shortOther: string;
    saveWords: string;
    confirmTitle: string;
    confirmBody: string;
    confirmBuy: string;
    cancel: string;
    bought: string;
    saved: string;
    unownedNote: string;
    closed: string;
    offline: string;
    failed: string;
    retry: string;
    /** The sky behind the stand: its key, its scenes, and the weather it can follow. */
    sky: {
      label: string;
      night: string;
      choices: { auto: string; clear: string; rain: string; snow: string; leaves: string; butterflies: string; stars: string };
      conditions: { clear: string; partly: string; cloudy: string; fog: string; drizzle: string; rain: string; snow: string; storm: string };
      seasons: { spring: string; summer: string; autumn: string; winter: string };
    };
    /** The orbital station the shop is (Chi, 2026-10-13). */
    station: { orbit: string };
    /** The shop's own currency: how it is earned, and the supply that may one day be bought. */
    energy: {
      wallet: string;
      open: string;
      balance: string;
      fromLearning: string;
      fromSupply: string;
      howTitle: string;
      ruleSave: string;
      ruleReview: string;
      /** Hangyumi's own line: what it has paid, and how (+3 to +12 a letter, at most 333 a day). */
      fromGame: string;
      ruleGame: string;
      packsTitle: string;
      rate: string;
      story: string;
      soon: string;
      future: string;
      separate: string;
      rewardSave: string;
      rewardReview: string;
      rewardPaid: string;
      rewardMixed: string;
      previewReward: string;
    };
    loading: string;
    toCosmic: string;
    toStandard: string;
    language: string;
    freeTryOn: string;
    preview: string;
    selectPrompt: string;
    boutique: {
      openStory: string; closeStory: string;
      title: string; intro: string; map: string; curator: string; welcome: string; overview: string;
      trying: string; wearing: string; removed: string; saving: string; pieces: string; all: string;
      stories: { companion: string; original: string; station33: string; collection03: string; specimen: string };
    };
    browse: {
      all: string; shopView: string; wardrobe: string; filters: string; country: string; collection: string; ownedOnly: string;
      clear: string; saving: string; autoSave: string; notWorn: string;
      /** Collection 04's shelf; {count} in seeAll is a number of pieces. clearNew leaves the new arrivals. */
      newArrivals: string; newArrivalsNote: string; seeAll: string; clearNew: string;
      /**
       * The name search (Chi, 2026-12-07: 名稱搜尋), in any of the seven
       * languages; {query} is what was typed. quick names the row of quick
       * filters; remembered says the shop opened where it was left.
       */
      search: string; searchHint: string; clearSearch: string; searchResult: string;
      quick: string; remembered: string; preview: string;
      /** The filter sheet. {count} is a number of pieces; {filter} a choice's label. */
      refine: {
        sort: string; sorts: { recommended: string; priceLow: string; priceHigh: string; newest: string };
        price: string;
        ownership: string; ownerships: { unowned: string; owned: string; affordable: string };
        colour: string; colourNote: string;
        colours: { gold: string; red: string; violet: string; green: string; blue: string; neutral: string };
        origin: string;
        /** A Living Specimen's texture, and every piece's finish (Chi, 2026-12-07: 依質感和光澤篩). */
        texture: string; textureNote: string;
        finish: string; finishNote: string;
        finishes: { metal: string; glass: string; gloss: string; matte: string };
        priceNote: string;
        showOne: string; showOther: string; none: string; reset: string; remove: string;
      };
      departments: { eyes: string; eyewear: string; earrings: string; brow: string; necklace: string; head: string; neck: string; pin: string; mouth: string; charm: string; material: string };
    };
    /**
     * The egg and who hatches from it (Chi, 2026-12-10: 會孵化的蛋).
     * collected: {count} hatched of {total}. progress: {count} words kept of
     * {needed}. leftOne/leftOther: words still to keep, {count}. clueNone,
     * clueColour, clueVoice: what the shell has let out with none, one and two
     * thirds of its words (Chi, 2026-12-11: 維持隨機，加上線索); listen is the
     * key that plays the voice. revealSeal: this is the {count}th of {total}.
     */
    egg: {
      title: string; note: string; collected: string; locked: string; hint: string; progress: string;
      leftOne: string; leftOther: string; clueNone: string; clueColour: string; clueVoice: string; listen: string; ready: string; hatch: string; hatching: string; bring: string; limited: string;
      revealTitle: string; revealSeal: string; close: string;
    };
    /**
     * The Living Specimens' cards and the side-by-side try-on (Chi,
     * 2026-12-07: 標本卡片, 左右對照試穿). live marks a skin that moves;
     * alive, one of the thirty-nine pieces that move on her (2026-12-08: 活);
     * {a} and {b} in comparing are the two looks' names.
     */
    specimen: {
      live: string; alive: string; soul: string; compare: string; compareHint: string; now: string; choose: string; endCompare: string; comparing: string;
    };
    categories: { featured: string; jewelry: string; eyes: string; materials: string; wear: string; small: string; owned: string };
    countries: { all: string; basic: string; tw: string; us: string; fr: string; it: string; es: string };
  };

  /**
   * Hangyumi, Hangman with Yumi (lib/hangyumi). {level}: B1–C2. {count}: a
   * number. {letter} and {word}: cookies a letter and for the word.
   * {earned} and {cap}: today's cookies and the daily 333. {language}: a
   * learning language's name in the interface language. {char}: one letter.
   */
  /** Yumi's little ones up close, what they remember, and the friendships (Chi, 2026-12-10). */
  family: {
    look: string;
    lookHint: string;
    pieces: string;
    back: string;
    dayOne: string;
    day: string;
    wordsOne: string;
    wordsOther: string;
    growOne: string;
    growOther: string;
    reviewedOne: string;
    reviewedOther: string;
    /** Under how far the next form is: {count} words reviewed are one more. */
    growsByReview: string;
    grown: string;
    /** The five forms, in order (Chi, 2026-12-12: 寶寶 → 少年 → 成年 → 完全體 → 究極體). */
    stages: [string, string, string, string, string];
    /** The track of its five forms, for a screen reader. */
    formsLabel: string;
    /** The next form's shadow, for a screen reader. */
    nextForm: string;
    /** The evolution studio (Chi, 2026-12-13): said as it starts, the key that skips it, and its new name's line. */
    /** One that has had its words and waits to be tapped (components/family/EvolutionCapsule.tsx). `ripeLine` away from the home; on it, `ripeHere` for one she wears, `ripeHereOff` for one she does not. */
    ripe: string;
    evolveKey: string;
    ripeCall: string;
    ripeLine: string;
    ripeHere: string;
    ripeHereOff: string;
    ripeGo: string;
    /** Who stays beside her on the homes (Chi, 2026-12-17: 身邊最多 3 隻，其他在家; components/family/BesideHer.tsx). `besideKey` is the paw key's label ({here}, {home}); `besideNews*` its mark's (Chi, 2026-12-20: 平常不提示，有新消息才亮); the rest the fan's (角落扇形展開), `besideWords` the chip under each, how many words to its next form, and `besideCame`/`besideWent` said as one walks over or home. */
    besideKey: string;
    besideTitle: string;
    besideHere: string;
    besideHome: string;
    besideRipe: string;
    besideNewsNew: string;
    besideNewsRipe: string;
    besideWords: string;
    besideCame: string;
    besideWent: string;
    besideClose: string;
    besideAbout: string;
    /** A new little one put on with every seat beside her taken (Chi, 2026-12-19). */
    roomAsk: string;
    roomKeep: string;
    roomBack: string;
    /** On the Wear it key: what it takes off, and from where. */
    replaces: string;
    evolving: string;
    skipEvolution: string;
    evolved: string;
    /** The capsule's stamp once its three seals are broken (Chi, 2026-12-19: 封印解除 · 進化許可). A stamp: short. */
    sealStamp: string;
    /** The card printed once a new form is home (Chi, 2026-12-19: 新形態登錄). {count}: the forms it has had, of five. */
    registryTitle: string;
    registryForms: string;
    /** Its element, by the elements' ids (lib/shop/elements.ts). */
    elements: { fire: string; water: string; grass: string; wood: string; stone: string; divine: string };
    listen: string;
    recall: string;
    reveal: string;
    remembered: string;
    forgot: string;
    glad: string;
    kind: string;
    another: string;
    none: string;
    saveFailed: string;
    newWord: string;
    heldBack: string;
    keep: string;
    keptNew: string;
    wishTitle: string;
    wishKeep: string;
    wishDone: string;
    diary: string;
    diaryEmpty: string;
    heldOne: string;
    heldOther: string;
    diaryRemembered: string;
    diaryForgot: string;
    diaryKept: string;
    diaryWish: string;
    /** A word’s level in plain words (LevelLabel). */
    levels: { A2: string; B1: string; B2: string };
    bookClose: string;
    older: string;
    newer: string;
    hearAgain: string;
    askAgain: string;
    pageRememberedOne: string;
    pageRememberedOther: string;
    pageKeptOne: string;
    pageKeptOther: string;
    pageHeldOne: string;
    pageHeldOther: string;
    pageSign: string;
    grew: string;
    grewOne: string;
    grewOther: string;
    anniversary: string;
    anniversaryLine: string;
    visitKey: string;
    found: string;
    count: string;
    album: string;
    albumNote: string;
    unmet: string;
    metAll: string;
    dismiss: string;
    eggReady: string;
    eggOpen: string;
    eggFailed: string;
    /** The egg filled by the word just kept (components/family/EggMoment.tsx): it can be opened; where it is; the key. */
    eggMoment: string;
    /** While the light carries the word into it: that it is the last one (the word under it). */
    eggLastWord: string;
    eggMomentHere: string;
    /** Away from home: it hatches beside Yumi there. */
    eggCallLine: string;
    eggGoOpen: string;
    eggGoHomeOpen: string;
    /** Its last words counted down, after each of them: how many to go, then what follows. */
    eggLeftOne: string;
    eggLeftOther: string;
    eggLeftLine: string;
    /** On the paw key while it waits to be opened. */
    eggOnPaw: string;
    /** What two friends do, under their names in the list. */
    does: Record<"visit" | "gifts" | "pour" | "nap" | "duet" | "orbit" | "chase" | "thread" | "relay" | "eclipse", string>;
  };

  petCare: {
    today: string;
    helpForMe: string;
    said: string;
    closer: string;
    learned: string;
    spotFound: string;
    strokeHint: string;
    strokeKey: string;
    spots: string;
    movesKey: string;
    bond: string;
    level: string;
    nextOne: string;
    nextOther: string;
    allLearned: string;
    lockedAt: string;
    bondHow: string;
    movesHint: string;
    /** While a move is played: what a finger may do, as a key too; and how to be done with it. */
    showHand: string;
    showDoze: string;
    showSkip: string;
    /** {name}, {found}, {total} */
    skyLit: string;
    /** {found}, {total} */
    skies: string;
    back: string;
    nameKey: string;
    renameKey: string;
    nameLabel: string;
    nameHint: string;
    nameSave: string;
    nameReset: string;
    nameLoved: string;
    nameAsk: string;
    later: string;
    cards: string;
    cardNote: string;
    cardNoteLine: string;
    cardSee: string;
    cardsEmpty: string;
    cardsCount: string;
    cardTurn: string;
    cardThere: string;
    cardsClose: string;
    cardOut: string;
    eggTouch: string;
    eggAnswer: string;
    moves: Record<"hand" | "spin" | "flip" | "doze" | "sing" | "watch" | "stars", string>;
    /** Its state, the key that helps, how that is done, and what it says after. */
    situations: Record<"wet" | "cold" | "tangled" | "muddy" | "hiccups" | "dark" | "hot" | "bored" | "sleepy", { is: string; ask: string; how: string; done: string }>;
    /** On the back of a postcard, by the light it was taken in. */
    messages: Record<"morning" | "dusk" | "night", string>;
  };

  hangyumi: {
    title: string;
    /** Its name in the reader's language, under the title on the games hub (Chi, 2026-11-12: "夜鱗之繩"). */
    subtitle: string;
    open: string;
    back: string;
    /** The rules sheet's switch for the game's sound effects. */
    sound: string;
    /** Its switch for dealing the reader's own words first (Chi, 2026-12-28), and when that takes effect. */
    ownFirst: string;
    ownFirstNote: string;
    /** The game's own learning-language key: {language} is the language's name. */
    language: string;
    languageTitle: string;
    languageNote: string;
    level: string;
    levelChoice: string;
    /** The cookies there are to spend, and today's share of the 333. */
    balance: string;
    /** The level's rewards, beside a cookie: a letter (a character in Chinese), the word. */
    rewardLetter: string;
    rewardChar: string;
    rewardWord: string;
    stop: string;
    soundFailed: string;
    nextLevel: string;
    nextLanguage: string;
    clue: string;
    partsOfSpeech: { noun: string; verb: string; adj: string; adv: string; idiom: string; phrase: string };
    /** Over the clue of a word the reader saved. */
    ownWord: string;
    word: string;
    hidden: string;
    lettersLabel: string;
    charactersLabel: string;
    guessKey: string;
    usedKey: string;
    missesLeftOne: string;
    missesLeftOther: string;
    pieces: { eye: string; arm: string; body: string };
    nextPiece: string;
    studio: string;
    studioWon: string;
    studioLost: string;
    today: string;
    todayLabel: string;
    roundEarned: string;
    wordPaid: string;
    /** What a saved word paid as a review, beside the game's own. */
    reviewPaid: string;
    alreadyPaid: string;
    capped: string;
    capReached: string;
    won: string;
    wonBody: string;
    lost: string;
    lostBodyOne: string;
    lostBodyOther: string;
    lostBodyNone: string;
    /** A saved word, played: the review it was, and under it {when} it comes back ("in 6 days", "tomorrow"). */
    reviewedWon: string;
    reviewedLost: string;
    reviewedNext: string;
    answer: string;
    listen: string;
    /** Saving the round's word into the reader's vocabulary. */
    saveWord: string;
    savingWord: string;
    savedWord: string;
    alreadySaved: string;
    saveFailed: string;
    next: string;
    loading: string;
    missing: string;
    missingNote: string;
    review: string;
    failed: string;
    retry: string;
    offline: string;
    closed: string;
    rulesTitle: string;
    rules: {
      letters: string; misses: string; cap: string; accents: string;
      /** Whose words come, and what playing one does; the same in all three games. */
      learning: string;
      /** How Nightscale pieces are unlocked (2026-11-11). */
      nightscale: string;
    };
    /** Nightscale (2026-11-11): every third word won unlocks one of 24
        pieces. A tribute in symbols only: no line here may name a person,
        a team or a brand. */
    nightscale: {
      /** Over the stage: pieces held, {count} of {total}. */
      collection: string;
      /** The progress read aloud: {count} of {total} towards the next, {held} of {size} held. */
      progressLabel: string;
      collectionComplete: string;
      /** Over the piece a third win unlocked. */
      title: string;
      isNew: string;
      /** A third win with every piece already held. */
      allHeld: string;
      wear: string;
      wearing: string;
      worn: string;
      wearFailed: string;
      carryOn: string;
      /** Over the reveal: the piece's number, {seal}, and the collection. */
      revealSeal: string;
    };
    close: string;
    reviewPage: {
      title: string;
      intro: string;
      onlyReviewers: string;
      counts: string;
      missingCell: string;
      complete: string;
      approve: string;
      reject: string;
      undo: string;
      approveAll: string;
      statuses: { draft: string; approved: string; rejected: string };
      source: string;
      clues: string;
      saving: string;
      failed: string;
      play: string;
    };
  };
  /** Yumi Wordvault｜詞語秘藏: Hangyumi's sister game (Chi, 2026-10-26). Only
      what it says differently; the rest of its screen reads `hangyumi`. */
  wordvault: {
    title: string;
    /** The name on the game's signboard, where "Yumi Wordvault" would not fit. */
    short: string;
    /** Its name in the reader's language, under the title on the games hub. */
    subtitle: string;
    open: string;
    /** Skips the animation that is playing. */
    skip: string;
    languageNote: string;
    /** The energy copies a wrong guess sends out: U, then I, then O. */
    pieces: { eye: string; arm: string; body: string };
    nextPiece: string;
    studio: string;
    studioWon: string;
    studioLost: string;
    won: string;
    lost: string;
    missingNote: string;
    failed: string;
    offline: string;
    closed: string;
    rulesTitle: string;
    rules: { letters: string; misses: string; cap: string; chests: string };
    /** The streak over the stage: {count} words won in a row. */
    streak: string;
    /** What the streak track says to a screen reader. */
    streakLabel: string;
    streakLabelOne: string;
    chestMedium: string;
    chestPremium: string;
    /** The result card: what this word's chest gave. */
    rewardTitle: string;
    /** {count} extra cookies, outside today's 333. */
    rewardCookies: string;
    rewardItem: string;
    rewardLimited: string;
    /** Over a Mythic Vault piece's reveal (2026-11-11): its {origin} and the vault. */
    revealSeal: string;
    /** Over a medium chest's shelf piece's reveal (2026-11-12): where it came from. */
    revealShelfSeal: string;
    /** The line under a shelf piece's name in its reveal: shelf pieces have no intro of their own. */
    revealShelfIntro: string;
    origins: Record<"greek" | "norse" | "egyptian" | "chinese" | "celtic" | "mesopotamian", string>;
    rewardAllOwned: string;
    /** The note over the stage when a chest pays: {count} cookies. */
    chestPaid: string;
  };
  /** Yumi Starweaver｜織星者: the third word game (Chi, 2026-11-10). Only
      what it says differently; the rest of its screen reads `hangyumi`. */
  starweaver: {
    title: string;
    short: string;
    subtitle: string;
    open: string;
    skip: string;
    languageNote: string;
    /** The energy copies a wrong guess sends out: U, then I, then O. */
    pieces: { eye: string; arm: string; body: string };
    nextPiece: string;
    studio: string;
    studioWon: string;
    studioLost: string;
    won: string;
    lost: string;
    missingNote: string;
    failed: string;
    offline: string;
    closed: string;
    rulesTitle: string;
    rules: { letters: string; misses: string; cap: string; relics: string };
    /** Over the stage: this voyage's place in its seven, {count} of {total}. */
    voyage: string;
    /** Over the stage: relics held, {count} of {total}. */
    collection: string;
    /** What the progress says to a screen reader: {count} of {total}, {held} of {size}. */
    progressLabel: string;
    collectionComplete: string;
    /** The result card of a seventh voyage that brought a relic back. */
    relicTitle: string;
    relicNew: string;
    wear: string;
    wearing: string;
    worn: string;
    wearFailed: string;
    carryOn: string;
    /** A seventh voyage with every relic already held. */
    relicsAllHeld: string;
    /** The relic shown whole as it comes out of the gate: its seal, and the way out. */
    revealSeal: string;
    revealClose: string;
  };
  /** The games hub: one key on Home, then Hangyumi, Wordvault or Starweaver. */
  games: {
    title: string;
    open: string;
    back: string;
    choose: string;
    /** Under it: whose words come first (Chi, 2026-12-28). */
    ownFirst: string;
    /** Today's cookies from either game: {earned} of {cap}. */
    today: string;
    shared: string;
    /** One line on how a game is played, one on what it gives, the same
        shape on every card (Chi, 2026-11-12). */
    hangyumi: { howTo: string; reward: string };
    wordvault: {
      howTo: string;
      reward: string;
      /** The progress row: {count} words won in a row of {total}. */
      streak: string;
    };
    starweaver: { howTo: string; reward: string };
  };

  /**
   * Yumi's bilingual hello (lib/hello): the public invitation page, its
   * card, the sharer's editor and their list of invitations.
   * {name}: the sender's nickname or Exchange ID. {language}: a language's
   * name in the reader's interface language. {date}: a formatted date.
   */
  hello: {
    pageTitle: string;
    greeting: string;
    gift: string;
    yumiAlt: string;
    dragHint: string;
    privacyNote: string;
    /** On the share screen, for a hello made on a test build: why its link may not open yet. */
    testLink: string;
    /** On the hello page itself, when it is a test build serving it. */
    testPage: string;
    languageA: string;
    languageB: string;
    swap: string;
    restore: string;
    play: string;
    playFailed: string;
    /** Under the speakers on an iPhone or iPad, once one has been tapped: the silent switch mutes speech. */
    silentHint: string;
    missing: string;
    retry: string;
    retrying: string;
    voiceMenu: string;
    voiceFor: string;
    createYours: string;
    meet: string;
    addFriend: string;
    adding: string;
    requestSent: string;
    requestIncoming: string;
    respond: string;
    alreadyFriends: string;
    openChat: string;
    own: string;
    openApp: string;
    friendFailed: string;
    tryAgain: string;
    loading: string;
    revokedTitle: string;
    revokedBody: string;
    missingTitle: string;
    missingBody: string;
    editorTitle: string;
    editorIntro: string;
    stepWord: string;
    sourceSaved: string;
    sourceLookup: string;
    searchSaved: string;
    noSaved: string;
    lookupPlaceholder: string;
    lookupButton: string;
    lookingUp: string;
    lookupFailed: string;
    notSaved: string;
    stepLanguages: string;
    pickBoth: string;
    stepPreview: string;
    publicFields: string;
    create: string;
    creating: string;
    createFailed: string;
    created: string;
    shareLink: string;
    copyLink: string;
    copied: string;
    copyFailed: string;
    done: string;
    manageTitle: string;
    manageEmpty: string;
    newHello: string;
    revoke: string;
    revokeConfirm: string;
    revoked: string;
    revokeNote: string;
    createdOn: string;
    sendWithYumi: string;
    recentHello: string;
    /** Opens one of my hellos from the list. */
    openHello: string;
    /** Under "My Yumi invitations" in Settings. */
    settingsDescription: string;
    /** Making a hello refused for today's limit. */
    createLimit: string;
    /** Beside the sharer's account QR code on their hello. */
    accountQr: string;
    /** Above Create, for a reader with no nickname a hello would show: {id} is their @ID. */
    nicknamePrompt: string;
    nicknamePlaceholder: string;
    nicknameSave: string;
    nicknameSaving: string;
    nicknameInvalid: string;
    nicknameFailed: string;
    /** The chosen word has nothing a hello may carry (lib/hello/text.ts). */
    wordNotAllowed: string;
    /** A visitor's ask for a missing language failed this time. */
    fillFailed: string;
    /** ...and its tries are spent. */
    fillExhausted: string;
    /** After a hello is made: start the next one. */
    sendAnother: string;
    scanCaption: string;
    fillOnCreate: string;
    chooseWord: string;
    previewBadge: string;
    /** Sent with the link: who it is from and the word itself. */
    shareText: string;
    /** The page's heading, over the word Yumi holds. `greeting` and `gift` are the shared picture's. */
    bringsWord: string;
    keepWord: string;
    keeping: string;
    /** Which word it was saved as: the reader's own language may not be one of the two shown. */
    kept: string;
    keptAlready: string;
    keepFailed: string;
    seeWords: string;
    /** Opened inside another app (lib/hello/outside.ts): on an iPhone, and on Android. */
    outsideSafari: string;
    outsideAndroid: string;
    outsideOpen: string;
    /** ...when the key did not take them out of it. */
    outsideHelp: string;
    /** On Home, once the word taken before signing in is in the library. */
    giftKeptTitle: string;
    giftKeptLine: string;
  };
};
