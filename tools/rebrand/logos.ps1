Add-Type -AssemblyName System.Drawing
$out = $args[0]
New-Item -ItemType Directory -Force $out | Out-Null

function New-RoundPath([single]$x,[single]$y,[single]$w,[single]$h,[single]$tl,[single]$tr,[single]$br,[single]$bl) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  if ($tl -gt 0) { $p.AddArc($x,$y,2*$tl,2*$tl,180,90) } else { $p.AddLine($x,$y,$x,$y) }
  if ($tr -gt 0) { $p.AddArc($x+$w-2*$tr,$y,2*$tr,2*$tr,270,90) } else { $p.AddLine($x+$w,$y,$x+$w,$y) }
  if ($br -gt 0) { $p.AddArc($x+$w-2*$br,$y+$h-2*$br,2*$br,2*$br,0,90) } else { $p.AddLine($x+$w,$y+$h,$x+$w,$y+$h) }
  if ($bl -gt 0) { $p.AddArc($x,$y+$h-2*$bl,2*$bl,2*$bl,90,90) } else { $p.AddLine($x,$y+$h,$x,$y+$h) }
  $p.CloseFigure()
  return $p
}

# slug, letter, from, to, shape(corner radii as fractions of size: tl,tr,br,bl)
$brands = @(
  @('pokozo',    'P', '#fb7185', '#9f1239', @(0.5,0.5,0.5,0.5)),
  @('gamevoki',  'G', '#34d399', '#0e7490', @(0.26,0.26,0.26,0.26)),
  @('playquiko', 'P', '#e879f9', '#86198f', @(0.34,0.06,0.34,0.06)),
  @('zippygamez','Z', '#38bdf8', '#1e3a8a', @(0.14,0.14,0.14,0.14)),
  @('playvoxa',  'P', '#a78bfa', '#3730a3', @(0.5,0.5,0.16,0.16))
)

foreach ($b in $brands) {
  $slug=$b[0]; $letter=$b[1]; $c1=[System.Drawing.ColorTranslator]::FromHtml($b[2]); $c2=[System.Drawing.ColorTranslator]::FromHtml($b[3]); $r=$b[4]
  foreach ($size in 512,192) {
    $bmp = New-Object System.Drawing.Bitmap $size,$size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
    $g.Clear([System.Drawing.Color]::Transparent)
    $path = New-RoundPath 0 0 $size $size ($r[0]*$size) ($r[1]*$size) ($r[2]*$size) ($r[3]*$size)
    $rect = New-Object System.Drawing.RectangleF 0,0,$size,$size
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect,$c1,$c2,45
    $g.FillPath($brush,$path)
    # inner soft ring
    $inset = $size*0.07
    $ring = New-RoundPath $inset $inset ($size-2*$inset) ($size-2*$inset) ([Math]::Max(0,$r[0]*$size-$inset)) ([Math]::Max(0,$r[1]*$size-$inset)) ([Math]::Max(0,$r[2]*$size-$inset)) ([Math]::Max(0,$r[3]*$size-$inset))
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(70,255,255,255)), ([single]($size*0.012))
    $g.DrawPath($pen,$ring)
    # letter
    $font = New-Object System.Drawing.Font 'Segoe UI', ([single]($size*0.52)), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat; $sf.Alignment='Center'; $sf.LineAlignment='Center'
    $textRect = New-Object System.Drawing.RectangleF 0,($size*0.02),$size,$size
    $g.DrawString($letter,$font,[System.Drawing.Brushes]::White,$textRect,$sf)
    # gold accent bar
    $gold = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#f5c14a'))
    $bar = New-RoundPath ($size*0.62) ($size*0.8) ($size*0.2) ($size*0.04) ($size*0.02) ($size*0.02) ($size*0.02) ($size*0.02)
    $g.FillPath($gold,$bar)
    $g.Dispose()
    $bmp.Save((Join-Path $out ("{0}-{1}.png" -f $slug,$size)), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
  }
}
"done"
