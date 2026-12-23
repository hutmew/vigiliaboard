# 画面とコンポーネントの配置

Vigilia Board の UI モックは Vite と React Router で動きます。[Next.js のプロジェクト構成](https://nextjs.org/docs/app/getting-started/project-structure#organizing-your-project)を参考に、画面だけで使うファイルをその画面の隣に置き、複数の画面で使う処理を機能ごとにまとめています。

## 画面からコードを探す

URL とページの対応は [app/router.tsx](../apps/web/src/app/router.tsx) で定義します。フォルダー名の `[id]` はルーターの `:id` に対応します。各ページはアクセス時に読み込みます。フォルダーを追加しても URL は自動生成されません。

```text
apps/web/src/
├── app/
│   ├── layout.tsx                         サイドバー、検索、ページの表示領域
│   ├── page.tsx                           Overview
│   ├── _components/
│   │   ├── shell/                         共通ナビゲーション
│   │   └── overview/                      Overview のグラフと優先度順の一覧
│   ├── findings/
│   │   ├── page.tsx                       /findings
│   │   ├── _components/FindingPreview.tsx 一覧から開くプレビュー
│   │   ├── _lib/matrix.ts                 重要度と状態の集計
│   │   └── [id]/
│   │       ├── page.tsx                   /findings/:id
│   │       ├── _components/               根拠、観測結果、操作履歴
│   │       └── raw/[observationId]/page.tsx
│   └── settings/
│       ├── [section]/page.tsx             設定のタブと表示するセクション
│       └── _components/                   general、exclusions、budgets、engines
├── features/                              findings、fixes、scans の共有処理
├── components/
│   ├── ui/                                shadcn/ui の生成ファイル
│   ├── data-table/                        列定義、並べ替え、ページ送り
│   └── charts/                            軸、凡例、キーボード操作
├── data/                                  モックデータと状態の更新処理
├── lib/                                   日時の書式、URL、ページ計算
└── styles/                                テーマと共通レイアウト
```

## 分割の基準

- **その画面で完結する変更**は `page.tsx` の隣に置きます。ページが URL と状態を読み、子の `_components` が表の行、プレビュー、フォームなどを描画します。表示から独立してテストできる集計や入力の検証は `_lib` に置きます。
- **同じ機能を複数の画面から使う場合**は `features/<機能名>` に移します。たとえば、一覧と詳細で前後の指摘を同じ順序で開くために、[移動先の計算](../apps/web/src/features/findings/navigation.ts)を共有しています。
- **機能をまたぐ表示や操作**は `components` に置きます。[DataTable](../apps/web/src/components/data-table/DataTable.tsx) は並べ替えの向きを示し、どの列を並べ替えられるかは各画面が決めます。共通部品から各ページの内部ファイルは参照しません。

## shadcn/ui の使い方

[既存の Vite プロジェクト向け手順](https://ui.shadcn.com/docs/installation/vite)に沿って、[components.json](../apps/web/components.json) に Base UI 版の `base-nova` を指定しました。[Button](https://ui.shadcn.com/docs/components/base/button) や Sheet などの生成コードはそのまま使います。

見た目を変える場所は変更の範囲で決まります。紫のアクセント、サイドバー、ライトとダークの色は [tokens.css](../apps/web/src/styles/tokens.css) に集めています。特定の画面だけで必要な幅や改行は、その部品を使う側で Tailwind の `className` を指定します。たとえば、[指摘の行](../apps/web/src/app/findings/_components/FindingRow.tsx) では件名のセルを `whitespace-normal` にして、小さい画面で長い件名を折り返します。

部品を追加するときは `apps/web` で `bunx shadcn add <部品名>` を実行します。独自の操作を複数画面で使う場合は、生成先の外に置いた部品で組み合わせます。

## 変更の確認

[README の検証手順](../README.md#check-the-mock)で型、データ、ビルドと Chromium の操作を確認できます。スタイルの検査では、アプリ側の色や余白がデザイントークンに従っているかを検査します。生成した `components/ui` は独自のスタイル規則の対象外です。未定義の `--ag-*` 変数は生成ファイルを含めて検査します。

[画面設計](ui-review.md)にはライトとダークの表示例、スマホでの配置、設定の保存範囲をまとめています。
