// SPDX-License-Identifier: MPL-2.0
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
static class ShellIdentity {
 [ComImport,Guid("00021401-0000-0000-C000-000000000046")] class ShellLink {}
 [StructLayout(LayoutKind.Sequential, Pack=4)] struct Key { public Guid fmt; public uint id; }
 [StructLayout(LayoutKind.Explicit,Size=24)] struct Value {
   [FieldOffset(0)] public ushort vt;
   [FieldOffset(8)] public IntPtr ptr;
 }
 [ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Props {
  void GetCount(out uint count);
  void GetAt(uint index,out Key key);
  void GetValue(ref Key key,out Value value);
  void SetValue(ref Key key,ref Value value);
  void Commit();
 }
 public static void Mark(string path){
  object obj=new ShellLink();
  var file=(IPersistFile)obj;file.Load(path,2);
  var store=(Props)obj;
  Key k=new Key{fmt=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),id=5};
  Value v=new Value{vt=31,ptr=Marshal.StringToCoTaskMemUni("Astra.Browser.Desktop")};
  try{store.SetValue(ref k,ref v);store.Commit();file.Save(path,true);}
  finally{Marshal.FreeCoTaskMem(v.ptr);Marshal.FinalReleaseComObject(obj);}
 }
}
