Add-Type -AssemblyName System.Drawing
$bitmap=[Drawing.Bitmap]::new(256,256)
$g=[Drawing.Graphics]::FromImage($bitmap)
$g.Clear([Drawing.ColorTranslator]::FromHtml('#161923'))
foreach($i in 0..8){
if($i -eq 1 -or $i -eq 4){continue}
$color=if($i -eq 2){'#65E0C0'}else{'#8E91FF'}
$g.FillRectangle([Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($color)),30+($i%3)*68,30+[math]::Floor($i/3)*68,60,60)
}
[IO.Directory]::CreateDirectory("$pwd/build")
$bitmap.Save("$pwd/build/icon.png",[Drawing.Imaging.ImageFormat]::Png)
$bytes=[IO.File]::ReadAllBytes("$pwd/build/icon.png")
[IO.File]::WriteAllBytes("$pwd/build/icon.ico",[byte[]](@(0,0,1,0,1,0,0,0,0,0,1,0,32,0)+[BitConverter]::GetBytes([int]$bytes.Length)+@(22,0,0,0)+$bytes))
