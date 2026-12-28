// 日本語版のコンテンツ。data.js（英語版）と同じ項目を上書きします。
// Japanese content — overrides the matching fields in data.js. Wording follows the 履歴書.

export default {
  profile: {
    role: 'ソフトウェアエンジニア · フルスタック & ML',
    location: 'デリー、インド',
    status: 'インド・日本での就職を希望',
  },

  roles: ['フルスタックエンジニア', 'バックエンド開発者（Java · Spring Boot）', 'AI・機械学習エンジニア', '日本語も話せるエンジニア'],

  hero: {
    sub: 'Spring Boot・React・FastAPI を中心に、プロダクトを企画から本番運用までつくるフルスタックエンジニアです。日本語での業務にも対応できます。',
  },

  companies: ['Infosys', 'Nagarro', 'TechDost', 'マニパル大学'],

  stats: [
    { value: 3, suffix: '社', label: 'インターン経験', note: 'Infosys · Nagarro · TechDost' },
    { value: 1000, suffix: '+', label: '件の同時注文に対応', note: 'Rotino 負荷テスト' },
    { value: 100, suffix: '+', label: '件 / 日の履歴書を処理', note: 'Oraculum 本番運用' },
    { value: 8.91, suffix: '', label: 'CGPA', note: 'Dean’s List ×3', decimals: 2 },
  ],

  marquee: ['フルスタック開発', 'LLM アプリケーション', 'Spring Boot', 'React & Vue', '機械学習', '日本語 · N3 相当 → N2'],

  bio: {
    lines: ['フルスタックのプロダクトと、', 'それを賢くする機械学習を', 'つくっています。'],
    body: [
      'マニパル大学ジャイプール校でコンピューターサイエンスを専攻（CGPA 8.91、Dean’s List）。Infosys でのエンタープライズ Java・React、Nagarro でのレスポンシブなフロントエンド、TechDost でのバックエンド開発と、3 つのインターンを通じてフルスタックの実務経験を積みました。',
      '新しい技術を継続的に学びながら、問題解決能力と責任感を持って業務に取り組みます。大気質予測のアンサンブル学習に関する論文も発表しました。',
    ],
    terminal: [
      ['location', 'デリー、インド'],
      ['education', 'B.Tech CSE · MUJ · 8.91'],
      ['focus', 'フルスタック · LLM · ML'],
      ['languages', 'English · 日本語（N3 相当・N2 学習中）'],
      ['status', '就職活動中 · 日本勤務も可'],
    ],
  },

  japan: {
    title: ['日本で働く', '準備ができています。'],
    sub: 'Ready to work in Japan.',
    body: [
      '日本語学習に力を入れており、JLPT N4 と NAT 3Q（N3 相当）を取得し、現在は N2 レベルを学習中です。読み書き・会話ができ、日本語での業務環境にも対応できます。',
      'ソフトウェア開発・Web エンジニア職を希望しており、日本国内での勤務にも柔軟に対応可能です。',
    ],
    skills: ['読む', '書く', '会話', '日本語での業務'],
    current: '学習中',
    certified: '取得済み',
    qualified: '取得済み',
    timeline: [
      { date: '2020', title: 'CBSE 10年生 日本語', note: '満点（100%）で表彰' },
      { date: '2024.06', title: 'JLPT N4', note: '合格' },
      { date: '2024.06', title: 'NAT 4Q', note: '合格' },
      { date: '2025.06', title: 'NAT 3Q', note: '合格 · JLPT N3 相当' },
    ],
  },

  projects: {
    oraculum: {
      category: 'AI キャリア支援',
      summary: '履歴書解析、キャリアロードマップ生成、カバーレター作成を LLM で実現する AI キャリア支援プラットフォーム。',
      meta: { role: 'フルスタック + AI 統合', status: '公開中', type: 'AI プラットフォーム' },
      imageNote: '公開サイト · oraculum-iota.vercel.app',
      challenge: '求職者は、自分の履歴書が採用担当者や ATS にどう評価されるのか、具体的なフィードバックを得る機会がほとんどありません。',
      approach: '履歴書を解析してキーワードを抽出し、個別のロードマップやカバーレターを生成する、LLM を活用した FastAPI サービス群を構築。',
      outcome: '1 日 100 件以上の履歴書を処理し、キーワード抽出精度 90% 以上を達成。',
      methodology: 'バックエンドは役割ごとに分けた FastAPI サービスで構成。PyPDF で解析、OpenAI API で分析と生成を行い、すべてのルートを JWT で保護しています。クライアントは Vue 3 + TypeScript。Vitest と Playwright のテストを CI で毎回実行し、テスト時間を 35%、デプロイエラーを 20% 削減しました。',
      metrics: ['1 日 100 件以上の履歴書を処理', 'キーワード抽出精度 90% 以上', 'テスト時間を 35% 削減', 'デプロイエラーを 20% 削減'],
      flow: ['履歴書の解析', 'LLM による分析', 'ロードマップ・カバーレター生成', 'JWT 認証', 'CI/CD・デプロイ'],
    },
    'india-market': {
      category: 'データエンジニアリング',
      summary: 'インドの株式・投資信託の日次データを収集・整形し、通常と異なる取引を検知して Power BI で可視化するデータ基盤。',
      meta: { role: 'データエンジニア', status: '実データで動作確認済み', type: 'データ基盤' },
      imageNote: 'NSE の実データによる結果 · 公開デモは架空のデータを使用',
      challenge: '取引所のデータは形式の変更や欠損があり、株式分割も反映されていません。そのため、通常の無償交付でも株価が 50% 急落したように見えることがあります。',
      approach: '元データをすべて保存したうえで整形・格納し、株式分割と無償交付に合わせて株価を調整。その後、7 つのルールで日々の取引を評価するパイプラインを構築しました。',
      outcome: '792 取引日、14,256 件の株価データを処理し、終値と出来高が取引所の元データとすべて一致することを確認しました。',
      methodology: 'NSE の日次ファイルを PySpark で整形し、Postgres に格納。dbt でレポート用テーブルの作成とテストを行い、スケジュールは Airflow で定義しています。すべて Docker 上で動作します。各アラートにはスコアと理由が付きます。GitHub Actions では、株式分割や株価操作を模したテストデータを使い、プッシュのたびにパイプライン全体を検証しています。',
      metrics: ['14,256 件の株価データ', 'NSE の終値・出来高と 100% 一致', '7 つのルールで 754 件のアラート', '自動テスト 37 件 + dbt データテスト 31 件'],
      flow: ['データ取得', '整形', '格納・モデリング', '異常検知', 'レポート'],
    },
    finnum: {
      category: 'LLM 研究',
      summary: '数値の書き方によって言語モデルの正答率がどう変わるかを、NSE の実際の株価データで調べたベンチマークと 3 つの研究。',
      meta: { role: '個人研究', status: '論文執筆中', type: '研究' },
      imageNote: '論文草稿の実測結果',
      challenge: '同じ値でも 12345678、1,23,45,678、1.23 crore など複数の書き方があり、それが正答率とトークン数にどれほど影響するかは明らかではありませんでした。',
      approach: '同じ質問を 5 種類の数値表記と 3 種類の表形式で出題するベンチマークを作成。さらに、小規模モデルの学習と、既存モデルへの数値エンコーディングの追加も行いました。',
      outcome: 'インド式の桁区切りは、既存モデルでは最も正答率が低い一方、その区切りで学習したモデルではルピーからクロールへの換算で最も高い 99.4% を記録しました（GPT-4 式の区切りは 26.7%）。',
      methodology: '研究 1 では、4 つの公開モデルを追加学習なしで評価。研究 2 では、桁の区切り方だけが異なる小規模 GPT を 12 個学習させました。研究 3 では、既存の数値エンコーディングを LoRA で Qwen2.5-0.5B に追加。数字を 1 つのトークンに置き換えると、正答率は 62% から 30～32% に下がり（3 回の学習の平均）、学習を長くしても解消しませんでした。自作のエンコーディングは既存手法を上回らず、その結果も論文に記載しています。なお、対象は小規模モデルと 15 銘柄に限られます。',
      metrics: ['追加学習なしの予測 14,400 件', 'ゼロから学習したモデル 12 個', '6 つの手法を比較', '自動テスト 133 件'],
      flow: ['ベンチマーク作成', '公開モデルの評価', 'ゼロからの学習', '手法の比較', '有意差の検定'],
    },
    rotino: {
      category: 'フードデリバリー',
      summary: 'ロールベースのアクセス制御と決済機能を備えた、フルスタックのフード注文プラットフォーム。',
      meta: { role: 'フルスタック開発', status: '公開中', type: 'Web プラットフォーム' },
      imageNote: 'UI イメージ図',
      challenge: '注文システムはアクセスが集中しても正確に動く必要があり、注文と決済は必ず一度だけ処理されなければなりません。',
      approach: 'MERN スタックで構築し、顧客と管理者を JWT のロールで分離。決済には Razorpay を採用しました。',
      outcome: '1,000 件以上の同時注文で負荷テストを行い、決済成功率 95% を達成。',
      methodology: 'React + Tailwind のフロントエンドが、MongoDB を使った Express/Node API と連携します。ロールで顧客と管理者のフローを分け、決済は Razorpay Sandbox API で処理。Render へのデプロイ前に、同時注文の負荷テストを実施しました。',
      metrics: ['1,000 件以上の同時注文', '決済成功率 95%', 'ロールベースのアクセス制御', 'Render にデプロイ'],
      flow: ['データモデリング', '認証・ロール', '注文フロー', '決済', '負荷テスト・デプロイ'],
    },
    'brahma-dms': {
      category: '災害対応',
      summary: 'シミュレーションのドローンとクアッドボットを、リアルタイムの地図上で連携させる災害対応プラットフォーム。',
      meta: { role: 'フルスタック開発', status: 'SAP Hackfest 準優勝', type: 'ハッカソン作品' },
      imageNote: 'UI イメージ図',
      challenge: '災害時には対応が追いつかないほどの速さで報告が届き、位置などの状況も失われがちです。',
      approach: '届いた報告をリアルタイムで地図に表示し、シミュレーションのドローンやクアッドボットを派遣する地理空間ダッシュボード。',
      outcome: '報告処理の遅延を 40% 短縮し、200 件以上の同時レポートに対応。',
      methodology: 'PHP/MySQL のバックエンドで事案を管理し、JavaScript + Leaflet.js のフロントエンドでリアルタイムに描画。ロボットシミュレーション層がドローンとクアッドボットの派遣を担当します。ハッカソンの限られた時間で開発し、SAP PSGitech Hackfest で準優勝しました。',
      metrics: ['200 件以上の同時レポート', '遅延を 40% 短縮', 'リアルタイムの地図表示', 'ドローン・クアッドボットのシミュレーション'],
      flow: ['報告の受付', '地図での可視化', 'ロボットシミュレーション', '派遣・連携', 'ライブデモ'],
    },
  },

  experience: {
    Infosys: {
      role: 'Java インターン（トレーニー）',
      period: '2026年1月 — 5月',
      text: 'フルスタックのエンタープライズプロジェクトに参加。Java・Spring Boot・Spring Security と MySQL でバックエンドを、React + TypeScript でフロントエンドを開発。JUnit・Mockito でテストし、SonarQube でコード品質を管理しました。',
    },
    Nagarro: {
      role: 'Web 開発インターン',
      period: '2025年5月 — 7月',
      text: 'レスポンシブなフロントエンドモジュールを開発し、モバイルでの使いやすさを 25% 向上、UI バグを 10% 削減しました。',
    },
    TechDost: {
      role: 'バックエンドインターン',
      period: '2024年6月 — 12月',
      text: 'Laravel で学校管理ポータル（利用者 500 名以上）を構築。PHP/MySQL の業務を自動化して手作業を 60% 削減し、クエリ最適化で API のレイテンシを 40% 改善しました。',
    },
    'Manipal University Jaipur': {
      company: 'マニパル大学ジャイプール校',
      role: 'コンピューターサイエンス学士',
      period: '2022 — 2026',
      text: 'CGPA 8.91。第 1・第 2・第 4 学期に Dean’s List（GPA 9.0 以上）として表彰。',
    },
  },

  research: {
    date: '2025年4月',
    summary: 'PM10（大気中の粒子状物質）濃度を予測する、ハイブリッド・メタアンサンブル学習モデル。複数のベース学習器をメタ学習器で統合し、単体のベースラインモデルより高い精度を実現しました。',
    results: [
      { value: 12, label: 'MAE 改善', note: 'ベースライン比' },
      { value: 15, label: 'RMSE 改善', note: 'ベースライン比' },
    ],
    pipeline: [
      ['データ', 'Pandas · NumPy'],
      ['ベース学習器', 'scikit-learn · XGBoost'],
      ['メタ学習器', 'スタッキング'],
      ['予測', 'PM10 濃度'],
    ],
  },

  awards: [
    { kind: 'ハッカソン', title: 'Code with Cisco 2025', rank: '準優勝（2位）', detail: 'スマートホームオートメーションのプロジェクト。' },
    { kind: 'ハッカソン', title: 'SAP PSGitech Hackfest', rank: '準優勝', detail: 'Brahma DMS：ドローンとクアッドボットによる災害管理。' },
    { kind: '学業', title: 'Dean’s List', rank: '3 学期', detail: '第 1・第 2・第 4 学期に GPA 9.0 以上で表彰。' },
    { kind: '語学', title: 'CBSE 10年生 日本語', rank: '満点', detail: '全国統一試験の日本語で満点を取得し表彰。' },
  ],

  certifications: [
    'OOP in Java — Oracle', 'データ構造とアルゴリズム — NPTEL', 'ソフトウェアテスト — NPTEL', 'Python — NPTEL',
    'CS50 — edX', 'CCNAv7 Enterprise', 'Red Hat System Admin II', 'Database SQL',
  ],
}
