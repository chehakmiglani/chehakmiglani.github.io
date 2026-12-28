// Content of the Fraud Detection page. Every number comes from that repository's reports/ folder or its recorded runs.
const REPO = 'https://github.com/chehakmiglani/fraud-detection'
const SRC = `${REPO}/blob/main/decision-service/src/main`

export const links = {
  repo: REPO,
  results: 'https://chehakmiglani.github.io/fraud-detection/',
  demo: `${REPO}#start-the-live-demo`,
  reports: `${REPO}/tree/main/reports`,
}

// [received, decided] in each second, exported from the decisions table on 27 December 2026.
export const runs = {
  service: [[4151,0],[1944,1010],[1976,1474],[2080,697],[2022,1869],[2025,2425],[1953,2932],[1936,3179],[2047,3690],[2028,197],[1989,0],[2000,0],[2046,0],[1954,0],[2000,0],[2000,0],[2000,0],[2000,0],[2012,0],[1988,0],[2012,0],[1995,0],[2003,0],[2033,0],[1957,0],[2000,0],[2004,0],[2041,0],[1804,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,2376],[0,5386],[0,5425],[0,7079],[0,5643],[0,7725],[0,7823],[0,1070]],
  infra: [[2282,1742],[1519,1933],[1500,1553],[1500,1573],[1512,1500],[1488,1500],[1500,1496],[1500,1491],[1500,1513],[1500,1458],[1500,1536],[1500,1506],[1500,1500],[1500,1500],[1500,1500],[700,700],...Array(25).fill([0,0]),[13893,0],[27407,0],[1500,0],[1509,0],[1491,0],[1500,0],[1500,0],[1500,0],[699,0],...Array(24).fill([0,0]),[0,793],[0,9831],[0,10619],[0,9530],[0,12558],[0,7668]],
}

const JAVA = `${SRC}/java/dev/fraud/decision`

export const code = {
  kafka: {
    file: 'KafkaConfig.java', href: `${JAVA}/KafkaConfig.java`,
    text: `DefaultErrorHandler errorHandler() {
    var handler = new DefaultErrorHandler(
        new FixedBackOff(1000, UNLIMITED_ATTEMPTS));
    handler.setClassifications(Map.of(), true);
    return handler;
}`,
  },
  redis: {
    file: 'history.lua', href: `${SRC}/resources/history.lua`,
    text: `local member = ARGV[a + 2] .. ':' .. ARGV[a]
local rows = redis.call('ZRANGEBYSCORE', KEYS[k], t - day, '(' .. t, 'WITHSCORES')
for i = 1, #rows, 2 do
  if rows[i] ~= member then … end
end
redis.call('ZADD', KEYS[k], t, member)
redis.call('ZREMRANGEBYSCORE', KEYS[k], '-inf', '(' .. t - keep)
redis.call('PEXPIRE', KEYS[k], keep)`,
  },
  postgres: {
    file: 'DecisionStore.java', href: `${JAVA}/DecisionStore.java`,
    text: `with d as (
  insert into decisions (payment_id, request_hash, …)
  values (?, ?, …)
  on conflict (payment_id) do nothing
  returning payment_id)
insert into outbox (payment_id, payload)
select payment_id, ?::jsonb from d`,
  },
  model: {
    file: 'DecisionPolicy.java', href: `${JAVA}/DecisionPolicy.java`,
    text: `boolean block = score >= blockThreshold || rules >= 2;
Outcome o = block ? Outcome.BLOCK
    : rules > 0 || score >= reviewThreshold || !h.available()
        ? Outcome.REVIEW : Outcome.APPROVE;`,
  },
  kubernetes: { file: 'k8s/decision-service.yaml', href: `${REPO}/blob/main/k8s/decision-service.yaml` },
}

// Share of the model's total gain, read from model/model.json. "history" is the seven account history inputs together.
export const gain = [['amount_to_balance', 47.8], ['hour_of_day', 18.3], ['dest_balance', 14.6], ['balance_left', 9.1], ['amount', 5.1], ['orig_balance', 3.3], ['is_transfer', 1.5], ['is_cash_out', 0.2], ['history', 0.08], ['dest_is_merchant', 0.06]]

const en = {
  title: 'Real-Time Fraud Detection',
  lede: 'A Java service that approves, reviews or blocks each payment. It keeps exactly one decision per payment, even when the services it depends on are killed.',
  linkText: { repo: 'Source code', results: 'Results page', demo: 'Run it yourself' },
  facts: [
    ['Built with', 'Java 17, Spring Boot, Kafka, Redis, PostgreSQL, XGBoost, Kubernetes'],
    ['Test data', 'PaySim: 6.4 million simulated mobile-money payments'],
    ['Load', '1,694,144 payments at 4,000 per second, on one laptop'],
    ['Speed', 'Median 54 ms, 99% within 1.2 s, after warm-up'],
  ],
  toc: { label: 'On this page', outage: 'Service crash', path: 'Payment path', fail: 'Failure cases', kafka: 'Kafka', redis: 'Redis', postgres: 'PostgreSQL', model: 'Model', kubernetes: 'Kubernetes', infra: 'Kafka, DB, Redis crash', bugs: 'What broke', tests: 'Results', detect: 'Accuracy', limits: 'Limits' },
  chart: { received: 'Received by Kafka', decided: 'Decided and stored', waiting: 'Waiting', axis: 'seconds since the test began', table: 'Show the numbers', second: 'Second' },
  fig1: {
    title: 'Both copies of the service are killed while payments keep arriving',
    note: 'Decisions stop for 30 seconds. Kafka holds the payments, and the restarted service catches up. All 60,000 received exactly one decision.',
    marks: [[9, 'Both copies killed']],
    alt: 'Received payments rise steadily to 60,000. Decided payments stop near 17,000 for 30 seconds, then catch up at 60,000.',
  },
  path: {
    title: 'What happens to one payment',
    text: 'Kafka is told a batch is finished only after PostgreSQL has committed it. Until then, a crash means the batch is read again.',
    steps: ['Drop IDs already decided', 'Read account history', 'Score: 2 rules + XGBoost', 'Save decision and event', 'Confirm batch to Kafka'],
    labels: { partitions: '6 partitions, by sender', copies: '2 copies', history: '24 h of activity per account', key: 'key: payment_id', same: 'same transaction', relay: 'sent after commit', offset: 'only after commit' },
    alt: 'Payments topic feeds the decision service. It reads Redis, saves the decision and outgoing event to PostgreSQL in one transaction, confirms to Kafka, and the event is then published to the decisions topic.',
  },
  fail: {
    title: 'What if it crashes here?',
    head: ['Failure', 'What happens next', 'Why the result is still correct'],
    rows: [
      ['Before the PostgreSQL commit', 'Kafka delivers the batch again', 'Nothing was saved. The Redis entry is the payment itself, so writing it again changes nothing'],
      ['After the commit, before Kafka is told', 'Kafka delivers the batch again', 'The payment ID already exists, so no second decision is made'],
      ['After an event is sent, before it is cleared', 'The same event is sent again', 'Its contents are identical. Readers must skip payment IDs they already know'],
      ['Two copies handle the same payment', 'One insert wins', 'The other adds neither a decision nor an event'],
      ['A retry arrives with different contents', 'The first decision stands', 'The mismatch is stored in payment_conflicts for a person to check'],
      ['Redis stops answering', 'Payments wait up to 45 seconds', 'After that they go to review. None is approved without its history'],
    ],
  },
  parts: {
    head: ['Setting', 'Value', 'Why'],
    source: 'Shortened from',
    kafka: {
      title: 'Kafka: no payment is skipped',
      text: 'By default, Spring Kafka skips a batch after ten failed tries. In a long outage that would silently lose payments, so this service retries every second until it succeeds.',
      rows: [
        ['Message key', 'sender account', 'Each sender’s payments stay in order'],
        ['enable-auto-commit', 'false', 'A batch is confirmed only after PostgreSQL has saved it'],
        ['max-poll-records', '200', 'One Redis call and one database transaction cover up to 200 payments'],
        ['acks, enable.idempotence', 'all, true', 'A retried send does not add a second copy to the topic'],
        ['assignment.strategy', 'CooperativeSticky', 'When one copy stops, the other keeps working on its own partitions'],
        ['Unreadable messages', 'payments.dlq', 'They move to their own topic with the reason, so they cannot block the payments behind them'],
      ],
    },
    redis: {
      title: 'Redis: account history in one call',
      text: 'One Lua script reads each account’s last 24 hours and records the new payment. It handles the whole batch as a single step, so no other request can change the history halfway through.',
      rows: [
        ['Keys', 'h:o:<account>, h:d:<account>', 'One sorted set for money sent, one for money received'],
        ['Score', 'payment time', 'The last hour and the last 24 hours are simple range reads'],
        ['Member', 'cents:payment_id', 'A retry overwrites its own entry, so nothing is counted twice'],
        ['Kept for', '48 hours', 'Late payments still find the history they need'],
        ['maxmemory-policy', 'noeviction', 'A full Redis reports an error instead of quietly forgetting accounts'],
        ['appendonly, save', 'yes, off', 'The log survives a crash. Snapshots were turned off because they paused Redis'],
      ],
    },
    postgres: {
      title: 'PostgreSQL: one decision, one event',
      text: 'The decision and its outgoing event are written by one statement. If the payment was already decided, d is empty and neither row is added.',
      rows: [
        ['decisions', 'primary key (payment_id)', 'The database itself refuses a second decision'],
        ['decisions', 'trigger refuse_change()', 'Updates and deletes are rejected, so the record cannot be quietly edited'],
        ['decisions', 'features, model_version', 'The exact inputs and model are saved, so any decision can be explained later'],
        ['decisions', 'request_hash', 'Shows when a retry has the same ID but different contents'],
        ['outbox', 'for update skip locked', 'Both service copies send events in batches of 500 without taking the same row'],
        ['outbox', 'delete after confirmation', 'An event is removed only once Kafka has accepted it'],
      ],
    },
    model: {
      title: 'The model and the final decision',
      text: 'XGBoost scores 16 inputs, and two rules run beside it: the payment empties the account, or the sender made at least four payments in the past hour. One rule alone sends a payment to review. It never blocks by itself, because that cut precision from 0.95 to 0.86 on validation data.',
      head: ['Step', 'Value', 'How it was chosen'],
      rows: [
        ['Training', 'hours 1–322', '4,433,703 payments'],
        ['Choosing limits', 'hours 323–354', '635,394 payments, also used to decide when training stops'],
        ['Final test', 'hours 355–743', '1,293,523 payments, never used for training or choosing limits'],
        ['Trees', '203, depth up to 6', 'Training stopped after 40 rounds without improvement'],
        ['Block limit', 'score ≥ 0.547', 'The lowest score that kept 95% of blocks correct'],
        ['Review limit', 'score ≥ 0.0002', 'Sends about 0.2% of payments to a person'],
      ],
      gainTitle: 'What the model relies on',
      gainHead: ['Input', 'Share of total gain'],
      history: '7 account history inputs',
      paras: [
        'Account history carries only 0.08% of the weight. In PaySim, 99.9% of senders appear once and none more than three times, so there is almost no history to learn from, and the four-payments rule never fires. The history system is tested for correctness, but this data cannot show how much it helps catch fraud.',
        'The hour matters because of how the data was simulated. Fraud arrives at about the same rate all day, while normal payments nearly stop at night: in hour 5, 22% of payments are fraud. A real system should not expect that.',
        'The model is trained in Python and runs inside the Java service. An automated test scores the same payments in both and fails if any score differs by more than 0.00001.',
      ],
    },
    kubernetes: {
      title: 'Kubernetes: a pod killed, then an update',
      text: 'Tested on a local k3s cluster at 1,000 payments per second. One pod was force-deleted, then a new version was rolled out. The longest pause was 1.0 second.',
      rows: [
        ['replicas × threads', '2 × 3', 'Matches the 6 Kafka partitions, so no thread sits idle'],
        ['maxUnavailable, maxSurge', '0, 1', 'A new pod must be ready before an old one stops'],
        ['PodDisruptionBudget', 'minAvailable: 1', 'Planned maintenance cannot remove both pods at once'],
        ['Readiness check', 'PostgreSQL, not Redis', 'The service can still answer without Redis, by sending payments to review'],
        ['NetworkPolicy', 'decision-service only', 'No other pod may reach PostgreSQL or Redis'],
        ['securityContext', 'non-root, read-only disk', 'A break-in has less to work with'],
      ],
    },
  },
  fig2: {
    title: 'Kafka, PostgreSQL and Redis are killed one after another',
    note: 'No decision is stored for about 58 seconds: first Kafka is down, then Redis needs time to reload its history. The service waits instead of deciding blind. All 75,000 payments were decided once, with their history.',
    marks: [[15.3, 'Kafka'], [29.7, 'PostgreSQL'], [44.5, 'Redis']],
    alt: 'Both lines stop near 24,000 when Kafka is killed. Received payments resume at 41 seconds, decisions at 74 seconds, and both reach 75,000.',
  },
  bugs: {
    title: 'What broke during testing',
    head: ['Problem found', 'Cause', 'Fix', 'Before', 'After'],
    rows: [
      ['Payments decided without account history in the full run', 'Redis paused while saving snapshots, and the time limit was only 250 ms', 'Snapshots off, limit raised to 1 second', '137,227', '0'],
      ['Payments decided without history after a Redis crash', 'Redis took about 20 seconds to reload', 'Wait up to 45 seconds. The cost is a longer pause', '51,049', '0'],
    ],
    extra: 'The live demo also worked on a laptop but not on GitHub, whose newer Linux kernel lacks the old firewall tables Docker was using. It now switches to the new ones, and every change to the code starts the full demo on GitHub as a test.',
  },
  tests: {
    title: 'Load and crash results',
    head: ['Test', 'Payments', 'Lost', 'Decided twice', 'Longest pause'],
    rows: [
      ['Normal running, 4,000 per second', '1,694,144', '0', '0', '1.8 s'],
      ['Both service copies killed', '60,000', '0', '0', '30 s'],
      ['Kafka, PostgreSQL and Redis killed', '75,000', '0', '0', '58 s'],
      ['Kubernetes: pod killed, then an update', '60,000', '0', '0', '1.0 s'],
    ],
    note: 'About 2% of payments were sent twice on purpose. The first test ran just before the 45-second Redis wait was added; that code acts only when Redis stops answering.',
    link: 'Raw reports',
  },
  detect: {
    title: 'How well it finds fraud',
    head: ['On 1,293,523 later payments, 4,258 of them fraud', 'Precision', 'Recall'],
    rows: [
      ['Blocked', '98.5%', '93.0%'],
      ['Blocked or sent to a person', '67.6%', '99.9%'],
      ['Two simple rules alone, for comparison', '91.3%', '97.2%'],
    ],
    paras: [
      'These scores are high because PaySim fraud is easy to spot: 97% of it empties the sender’s account. Real fraud is much harder, so expect much lower scores there.',
      'The model learned from earlier payments and was tested on later ones. Balances recorded after the payment were left out, because they do not exist when the decision is made and give the answer away. Accuracy is not reported: approving everything would score 99.7%.',
    ],
  },
  limits: {
    title: 'Known limits',
    items: [
      'Kafka, Redis and PostgreSQL each run as a single copy here. Real use needs replicas.',
      'Payments are ordered by sender, so a receiver’s history can miss a payment being handled at the same moment. In the full run, 99.99% of payments still had exactly the same inputs as in training.',
      'A payment that never reaches Kafka cannot be protected. The sender has to retry.',
      'The cloud setup for Azure is written and validated, but has not been deployed.',
    ],
  },
  credit: 'Data: PaySim by E. A. Lopez-Rojas and others, CC BY-SA 4.0.',
}

const ja = {
  title: 'リアルタイム不正検知',
  lede: '決済を 1 件ずつ「承認・要確認・拒否」に判定する Java サービスです。連携先のサービスが強制停止しても、1 件の決済に対して判定は必ず 1 つだけ残ります。',
  linkText: { repo: 'ソースコード', results: '結果ページ', demo: 'デモを動かす' },
  facts: [
    ['使用技術', 'Java 17、Spring Boot、Kafka、Redis、PostgreSQL、XGBoost、Kubernetes'],
    ['テストデータ', 'PaySim：モバイル送金のシミュレーションデータ 640 万件'],
    ['負荷', 'ノート PC 1 台で 1,694,144 件を毎秒 4,000 件で処理'],
    ['判定時間', '中央値 54 ms、99% が 1.2 秒以内（起動直後を除く）'],
  ],
  toc: { label: '目次', outage: 'サービスの停止', path: '処理の流れ', fail: '障害時の動作', kafka: 'Kafka', redis: 'Redis', postgres: 'PostgreSQL', model: 'モデル', kubernetes: 'Kubernetes', infra: '連携先の停止', bugs: '見つかった問題', tests: 'テスト結果', detect: '検知の精度', limits: '制約' },
  chart: { received: 'Kafka が受信', decided: '判定して保存', waiting: '待機中', axis: 'テスト開始からの秒数', table: '数値を表示', second: '秒' },
  fig1: {
    title: '決済が届き続ける中で、サービスを 2 台とも強制停止',
    note: '判定は 30 秒間止まりますが、その間の決済は Kafka が保持し、再起動したサービスが追いつきます。60,000 件すべてに判定が 1 つずつ残りました。',
    marks: [[9, '2 台とも停止']],
    alt: '受信件数は 60,000 件まで一定に増加。判定件数は約 17,000 件で 30 秒間止まり、その後 60,000 件に追いつく。',
  },
  path: {
    title: '1 件の決済が処理される流れ',
    text: 'PostgreSQL へのコミットが終わってから、初めて Kafka に処理完了を伝えます。その前に停止した場合は、同じバッチをもう一度読み込みます。',
    steps: ['判定済みの ID を除外', '口座の履歴を取得', 'ルール 2 つ + XGBoost', '判定とイベントを保存', 'Kafka に完了を通知'],
    labels: { partitions: '6 パーティション（送金元別）', copies: '2 台', history: '口座ごとの 24 時間の履歴', key: '主キー：payment_id', same: '同一トランザクション', relay: 'コミット後に送信', offset: 'コミット後のみ' },
    alt: 'payments トピックから判定サービスへ。Redis で履歴を取得し、判定と送信イベントを 1 つのトランザクションで PostgreSQL に保存。Kafka に完了を通知し、イベントを decisions トピックに送信する。',
  },
  fail: {
    title: 'ここで停止したらどうなるか',
    head: ['障害', 'その後の動作', '結果が正しい理由'],
    rows: [
      ['PostgreSQL のコミット前', 'Kafka が同じバッチを再送', '何も保存されていない。Redis には決済そのものを記録するため、再度書き込んでも変わらない'],
      ['コミット後、Kafka への通知前', 'Kafka が同じバッチを再送', '決済 ID がすでに存在するため、2 つ目の判定は作られない'],
      ['イベント送信後、送信済みにする前', '同じイベントを再送', '内容は同一。受信側は処理済みの決済 ID を読み飛ばす必要がある'],
      ['2 台が同じ決済を処理', '先に保存した方が有効', 'もう一方は判定もイベントも追加しない'],
      ['内容の異なる再送が届く', '最初の判定を維持', '違いを payment_conflicts に保存し、人が確認できる'],
      ['Redis が応答しない', '最大 45 秒待機', 'それを過ぎると要確認に回す。履歴なしで承認することはない'],
    ],
  },
  parts: {
    head: ['設定', '値', '理由'],
    source: '抜粋元：',
    kafka: {
      title: 'Kafka：決済を読み飛ばさない',
      text: 'Spring Kafka の標準設定では、10 回失敗したバッチは読み飛ばされます。長い障害では決済が失われるため、このサービスは成功するまで 1 秒ごとに再試行します。',
      rows: [
        ['メッセージキー', '送金元の口座', '送金元ごとに決済の順序を保つ'],
        ['enable-auto-commit', 'false', 'PostgreSQL への保存後にだけ、バッチの完了を通知する'],
        ['max-poll-records', '200', '最大 200 件を、Redis 呼び出し 1 回と 1 トランザクションで処理する'],
        ['acks, enable.idempotence', 'all, true', '再送しても、トピックに同じメッセージが重複しない'],
        ['assignment.strategy', 'CooperativeSticky', '1 台が停止しても、もう 1 台は担当パーティションの処理を続けられる'],
        ['読み取れないメッセージ', 'payments.dlq', '理由を付けて別のトピックに移し、後続の決済を止めない'],
      ],
    },
    redis: {
      title: 'Redis：口座の履歴を 1 回で取得',
      text: '1 つの Lua スクリプトで、各口座の過去 24 時間の履歴を読み取り、新しい決済を記録します。バッチ全体を 1 つの処理として実行するため、途中で他の処理が履歴を変えることはありません。',
      rows: [
        ['キー', 'h:o:<account>, h:d:<account>', '送金用と受取用に、ソート済みセットを 1 つずつ使う'],
        ['スコア', '決済時刻', '過去 1 時間と 24 時間を範囲指定で読み取れる'],
        ['メンバー', 'cents:payment_id', '再送時は同じ項目を上書きするため、二重に数えない'],
        ['保存期間', '48 時間', '遅れて届いた決済でも、必要な履歴を参照できる'],
        ['maxmemory-policy', 'noeviction', 'メモリ不足時は、履歴を黙って消さずにエラーを返す'],
        ['appendonly, save', 'yes, off', 'ログにより停止後も復元できる。スナップショットは Redis を一時停止させたため無効'],
      ],
    },
    postgres: {
      title: 'PostgreSQL：判定とイベントを 1 つずつ',
      text: '判定と送信イベントを 1 つの文で書き込みます。判定済みの決済では d が空になり、どちらの行も追加されません。',
      rows: [
        ['decisions', 'primary key (payment_id)', '2 つ目の判定をデータベース自体が拒否する'],
        ['decisions', 'trigger refuse_change()', '更新と削除を拒否し、記録の書き換えを防ぐ'],
        ['decisions', 'features, model_version', '入力値とモデルを保存し、後から判定の理由を説明できる'],
        ['decisions', 'request_hash', '同じ ID で内容の異なる再送を見つける'],
        ['outbox', 'for update skip locked', '2 台が同じ行を取り合わず、500 件ずつイベントを送信する'],
        ['outbox', '受信確認後に削除', 'Kafka が受け取ったイベントだけを削除する'],
      ],
    },
    model: {
      title: 'モデルと最終判定',
      text: 'XGBoost が 16 個の入力から採点し、2 つのルールも同時に確認します。「口座の残高をほぼすべて引き出す」「送金元が過去 1 時間に 4 件以上支払っている」の 2 つです。ルール 1 つだけでは要確認にとどめ、拒否はしません。拒否にすると、検証データで適合率が 0.95 から 0.86 に下がったためです。',
      head: ['項目', '値', '決め方'],
      rows: [
        ['学習', '1〜322 時間目', '4,433,703 件'],
        ['しきい値の決定', '323〜354 時間目', '635,394 件。学習を終える時点の判断にも使用'],
        ['最終評価', '355〜743 時間目', '1,293,523 件。学習にもしきい値の決定にも不使用'],
        ['決定木', '203 本、深さは最大 6', '40 回続けて改善しなかった時点で学習を終了'],
        ['拒否', 'スコア 0.547 以上', '拒否の 95% が正しくなる最も低いスコア'],
        ['要確認', 'スコア 0.0002 以上', '全体の約 0.2% を人が確認する'],
      ],
      gainTitle: 'モデルが重視している入力',
      gainHead: ['入力', 'gain 全体に占める割合'],
      history: '口座の履歴（7 項目の合計）',
      paras: [
        '口座の履歴の割合は 0.08% だけです。PaySim では送金元の 99.9% が 1 回しか登場せず、最多でも 3 回のため、学習できる履歴がほとんどありません。「4 件以上」のルールも一度も該当しません。履歴の仕組みが正しく動くことは確認しましたが、不正検知にどれほど役立つかは、このデータでは示せません。',
        '時間帯の割合が高いのは、データの作られ方によるものです。不正は 1 日を通してほぼ一定の件数で発生しますが、通常の決済は夜間にほとんどなくなります。5 時台では決済の 22% が不正です。実際のシステムでは、この傾向は期待できません。',
        'モデルは Python で学習し、Java サービス内で実行します。自動テストで同じ決済を両方で採点し、スコアの差が 0.00001 を超えると失敗します。',
      ],
    },
    kubernetes: {
      title: 'Kubernetes：Pod の停止と更新',
      text: 'ローカルの k3s クラスターで、毎秒 1,000 件の決済を流しながらテストしました。Pod を 1 つ強制削除し、その後に新しいバージョンへ更新しました。最長停止時間は 1.0 秒でした。',
      rows: [
        ['レプリカ × スレッド', '2 × 3', 'Kafka の 6 パーティションと一致し、空きスレッドが出ない'],
        ['maxUnavailable, maxSurge', '0, 1', '新しい Pod の準備ができてから、古い Pod を停止する'],
        ['PodDisruptionBudget', 'minAvailable: 1', '計画メンテナンスで 2 つの Pod が同時に止まるのを防ぐ'],
        ['Readiness の確認対象', 'PostgreSQL のみ', 'Redis がなくても、決済を要確認に回して応答できる'],
        ['NetworkPolicy', 'decision-service のみ', '他の Pod から PostgreSQL と Redis への接続を許可しない'],
        ['securityContext', '非 root、読み取り専用', '侵入された場合の影響を小さくする'],
      ],
    },
  },
  fig2: {
    title: 'Kafka、PostgreSQL、Redis を順番に強制停止',
    note: '約 58 秒間、判定は保存されません。まず Kafka が停止し、続いて Redis が履歴の再読み込みに時間を要したためです。履歴なしで判定せずに待機し、75,000 件すべてを履歴付きで 1 回ずつ判定しました。',
    marks: [[15.3, 'Kafka'], [29.7, 'PostgreSQL'], [44.5, 'Redis']],
    alt: 'Kafka の停止により両方の線が約 24,000 件で止まる。受信は 41 秒、判定は 74 秒に再開し、どちらも 75,000 件に達する。',
  },
  bugs: {
    title: 'テストで見つかった問題',
    head: ['問題', '原因', '対応', '修正前', '修正後'],
    rows: [
      ['全件テストで、口座の履歴なしに判定された決済', 'Redis がスナップショット保存中に停止し、待ち時間の上限も 250 ms と短かった', 'スナップショットを無効にし、上限を 1 秒に変更', '137,227', '0'],
      ['Redis の停止後、履歴なしに判定された決済', 'Redis の再読み込みに約 20 秒かかった', '最大 45 秒待機。その分、停止時間は長くなる', '51,049', '0'],
    ],
    extra: 'デモはノート PC では動きましたが、GitHub では起動しませんでした。GitHub の新しい Linux カーネルには、Docker が使っていた古いファイアウォールのテーブルがないためです。現在は新しい方式に切り替え、コードを変更するたびに GitHub 上でデモ全体を起動して確認しています。',
  },
  tests: {
    title: '負荷テストと障害テストの結果',
    head: ['テスト', '決済件数', '欠落', '二重判定', '最長停止時間'],
    rows: [
      ['通常運転（毎秒 4,000 件）', '1,694,144', '0', '0', '1.8 秒'],
      ['サービスを 2 台とも停止', '60,000', '0', '0', '30 秒'],
      ['Kafka、PostgreSQL、Redis を停止', '75,000', '0', '0', '58 秒'],
      ['Kubernetes：Pod の停止後に更新', '60,000', '0', '0', '1.0 秒'],
    ],
    note: '約 2% の決済は意図的に 2 回送信しています。最初のテストは、Redis を最大 45 秒待つ処理を追加する直前に実施しました。この処理は Redis が応答しないときだけ動作します。',
    link: 'レポートの元データ',
  },
  detect: {
    title: '不正検知の精度',
    head: ['評価用の 1,293,523 件（うち不正 4,258 件）', '適合率', '再現率'],
    rows: [
      ['拒否', '98.5%', '93.0%'],
      ['拒否または要確認', '67.6%', '99.9%'],
      ['比較：単純なルール 2 つのみ', '91.3%', '97.2%'],
    ],
    paras: [
      '数値が高いのは、PaySim の不正が見つけやすいためです。不正の 97% は送金元の残高をすべて引き出しています。実際の不正ははるかに見つけにくく、精度は大きく下がると考えられます。',
      '古い決済で学習し、新しい決済で評価しました。決済後の残高は判定時には存在せず、答えを含んでしまうため使用していません。すべて承認しても正解率は 99.7% になるため、正解率は載せていません。',
    ],
  },
  limits: {
    title: '現在の制約',
    items: [
      'Kafka、Redis、PostgreSQL はそれぞれ 1 台構成です。実運用では冗長化が必要です。',
      '決済の順序は送金元ごとに保証されるため、同時に処理中の決済が受取側の履歴に反映されないことがあります。それでも全件テストでは、99.99% の決済で入力値が学習時と完全に一致しました。',
      'Kafka に届かなかった決済は保護できません。送信側での再送が必要です。',
      'Azure 用の構成は作成と検証まで完了していますが、デプロイはしていません。',
    ],
  },
  credit: 'データ：PaySim（E. A. Lopez-Rojas ほか、CC BY-SA 4.0）',
}

export const text = { en, ja }
