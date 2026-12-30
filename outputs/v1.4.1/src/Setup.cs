// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Drawing;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;
[assembly:AssemblyTitle("Установка Astra Browser")]
[assembly:AssemblyProduct("Astra Browser")]
[assembly:AssemblyVersion("1.4.1.0")]
class Setup : Form {
 readonly Color night=Color.FromArgb(7,9,14),silver=Color.FromArgb(182,188,202);
 readonly string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"Programs\Astra Browser");
 Button main=new Button();
 CheckBox desktop=new CheckBox();
 Label status=new Label();
 ProgressBar progress=new ProgressBar();
 bool ready,busy;
 static void Unpack(string dst){
  if(Directory.Exists(dst))throw new IOException("Эта папка уже существует. Выберите другую папку.");
  Directory.CreateDirectory(dst);
  using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("Astra.zip"))
  using(var zip=new ZipArchive(input,ZipArchiveMode.Read)){
   string prefix=Path.GetFullPath(dst)+Path.DirectorySeparatorChar;
   foreach(var entry in zip.Entries){
    string output=Path.GetFullPath(Path.Combine(dst,entry.FullName));
    if(!output.StartsWith(prefix,StringComparison.OrdinalIgnoreCase)||entry.FullName.Contains(":"))throw new InvalidDataException();
    Directory.CreateDirectory(Path.GetDirectoryName(output));
    entry.ExtractToFile(output);
   }
  }
  foreach(string file in new[]{"Astra.exe","AstraPresence.exe",@"runtime\AstraEngine.exe",@"runtime\xul.dll",@"runtime\browser\omni.ja",@"runtime\browser\application.ini"}){
   if(!File.Exists(Path.Combine(dst,file)))throw new InvalidDataException(file);
  }
 }
 static void Shortcut(string dest,string path){
  dynamic sh=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
  dynamic link=sh.CreateShortcut(Path.Combine(dest,"Astra Browser.lnk"));
  link.TargetPath=path;link.IconLocation=path+",0";link.WorkingDirectory=Path.GetDirectoryName(path);link.Save();ShellIdentity.Mark(Path.Combine(dest,"Astra Browser.lnk"));
 }
 void Caption(string s,int y,float size,Color color){
  Label t=new Label();t.Text=s;t.SetBounds(38,y,474,45);t.Font=new Font("Segoe UI",size);t.ForeColor=color;Controls.Add(t);
 }
 public Setup(){
  Text="Astra Browser";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  BackColor=night;ForeColor=Color.White;Font=new Font("Segoe UI",10);StartPosition=FormStartPosition.CenterScreen;
  ClientSize=new Size(550,444);FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
  var logo=new PictureBox();logo.Image=new Icon(Icon,64,64).ToBitmap();logo.SetBounds(34,24,64,64);logo.SizeMode=PictureBoxSizeMode.Zoom;Controls.Add(logo);
  Caption("A S T R A",98,24,Color.White);
  Caption("Установка Astra Browser 1.4.1   ·   Windows x64",151,12,silver);
  status.SetBounds(42,204,466,64);status.ForeColor=silver;status.Text="Для текущего пользователя\r\n"+folder;Controls.Add(status);
  desktop.Text="Добавить ярлык на рабочий стол";desktop.Checked=true;desktop.SetBounds(42,278,460,35);Controls.Add(desktop);
  progress.SetBounds(42,290,466,6);progress.Style=ProgressBarStyle.Marquee;progress.Visible=false;Controls.Add(progress);
  main.SetBounds(42,344,466,54);main.Text="Установить ASTRA   →";main.FlatStyle=FlatStyle.Flat;main.BackColor=Color.White;main.ForeColor=night;main.Cursor=Cursors.Hand;main.Click+=Install;Controls.Add(main);
  FormClosing+=(o,e)=>{if(busy)e.Cancel=true;};
 }
 async void Install(object sender,EventArgs args){
  try{
   string path=Path.Combine(folder,"Astra.exe");
   if(ready){Process.Start(path);Close();return;}
   if(Directory.Exists(folder)){
    if(!File.Exists(Path.Combine(folder,"Astra.release")))throw new IOException("В папке уже есть файлы. Установка остановлена, чтобы их сохранить.");
    var lockFile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"Astra\Profile\parent.lock");
    if(File.Exists(lockFile)){
     try{using(File.Open(lockFile,FileMode.Open,FileAccess.Read,FileShare.None)){}}
     catch(IOException){throw new IOException("Закройте все окна ASTRA и нажмите «Повторить».");}
    }
    if(MessageBox.Show("Установить новую сборку? Закройте ASTRA. Предыдущая версия останется рядом в резервной папке. Профиль сохранится.",Text,MessageBoxButtons.OKCancel)!=DialogResult.OK)return;
   }
   busy=true;desktop.Visible=false;progress.Visible=true;main.Enabled=false;main.Text="Установка…";status.Text="Распаковываем браузер и встроенные модули…";
   string stage=folder+".stage-"+Guid.NewGuid().ToString("N");
   await Task.Run(()=>Unpack(stage));
   string backup=folder+".previous-"+DateTime.Now.ToString("yyyyMMddHHmmss");
   if(Directory.Exists(folder))Directory.Move(folder,backup);
   try{Directory.Move(stage,folder);}catch{if(Directory.Exists(backup)&&!Directory.Exists(folder))Directory.Move(backup,folder);throw;}
   try{DefaultBrowser.Register(path);}
   catch(Exception){MessageBox.Show("Не удалось добавить ASTRA в список браузеров Windows. Повторите попытку в настройках ASTRA.",Text);}
   ready=true;main.Text="Открыть ASTRA   →";status.Text="Готово. Для открытия Astra Control нажмите Ctrl + K.";
   Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.Programs),path);
   if(desktop.Checked)Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),path);
  }catch(Exception e){status.Text=e.Message;if(!ready){desktop.Visible=true;main.Text="Повторить";}}
  finally{busy=false;progress.Visible=false;main.Enabled=true;}
 }
 [STAThread] static int Main(string[] args){
  if(args.Length==2&&args[0]=="--extract"){
   try{Unpack(Path.GetFullPath(args[1]));return 0;}catch{return 2;}
  }
  Application.EnableVisualStyles();Application.Run(new Setup());return 0;
 }
}
