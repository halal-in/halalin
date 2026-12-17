<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <meta name="referrer" content="no-referrer">
    <title>{{ $title }} · Zawjan</title>
    <style>
        body { margin: 0; color: #203430; background: #f8f9f5; font: 1rem/1.7 system-ui, sans-serif; }
        header { background: #093721; color: white; }
        header div, main { max-width: 48rem; margin: auto; padding: 1.25rem clamp(1rem, 5vw, 3rem); }
        header div { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
        header strong { font: bold 1.6rem Georgia, serif; }
        header span { font-size: .875rem; }
        main { background: white; padding-bottom: 4rem; overflow-wrap: anywhere; }
        h1, h2 { color: #093721; font-family: Georgia, serif; line-height: 1.25; }
        h1 { font-size: clamp(2rem, 5vw, 2.7rem); margin-bottom: .5rem; }
        h1 + p, blockquote { background: #fff8e7; color: #714109; padding: .8rem 1rem; margin: 1rem 0; }
        h2 { margin-top: 2rem; }
        a { color: #106441; text-underline-offset: .2em; }
        li + li { margin-top: .5rem; }
        ul { padding-left: 1.3rem; }
        table { border-collapse: collapse; width: 100%; font-size: .925rem; }
        th, td { text-align: left; vertical-align: top; border: 1px solid #d8e3dd; padding: .65rem; }
        th { background: #e8f5ee; }
        @media (max-width: 38rem) {
            table, tbody, tr, td { display: block; }
            thead { position: absolute; clip-path: inset(50%); width: 1px; overflow: hidden; }
            tr { margin-bottom: .8rem; border: 1px solid #d8e3dd; }
            td { border: 0; }
            td:first-child { background: #e8f5ee; font-weight: 600; }
        }
    </style>
</head>
<body>
    <header><div><strong>Zawjan</strong><span>Uji coba tim</span></div></header>
    <main>
        {!! $content !!}
        <p>Tutup tab ini untuk kembali ke formulir pendaftaran.</p>
    </main>
</body>
</html>
