<#
  Fills a copy of the workbook in Excel and saves it: the half of
  make.ts that needs Excel itself (docs/05-explainers.md, "How a script
  drives Excel").

  Runs in Windows PowerShell 5.1, started by make.ts. The job file (JSON)
  says which workbook to open, which cells to write and where to save:
    { "source": "...xlsx", "output": "...xlsx",
      "cells": [ { "sheet": "Summary", "address": "B23", "value": 123.4 }, ... ],
      "limits": [ { "sheet": "Purchase", "address": "B5", "max": 600000, "message": "..." } ] }
  A value of null clears the cell; text starting with = is a formula.

  Uses its own new, hidden Excel, never one Riley has open, and makes sure
  it has closed before finishing. Prints one line of JSON at the end: the
  Excel process ID, and the Office user and organisation names (make.ts
  checks the saved file doesn't contain them).
#>
param([Parameter(Mandatory = $true)][string]$Job)

$ErrorActionPreference = 'Stop'
# Not $job: PowerShell names ignore case, so that would be $Job, the file's path.
$spec = Get-Content -Raw -Encoding UTF8 -LiteralPath $Job | ConvertFrom-Json

Add-Type -Namespace RJPACC -Name Win -MemberDefinition @'
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr hWnd, out uint processId);
'@

$excel = $null
$book = $null
$excelPid = 0
try {
  # A new Excel of our own: New-Object starts a separate Excel process.
  $excel = New-Object -ComObject Excel.Application
  $null = [RJPACC.Win]::GetWindowThreadProcessId([System.IntPtr]$excel.Hwnd, [ref]$excelPid)
  # Written down at once, so make.ts can stop this Excel if PowerShell itself is stopped.
  if ($spec.pidFile) { Set-Content -LiteralPath $spec.pidFile -Value $excelPid -Encoding ASCII }
  $excel.Visible = $false
  $excel.DisplayAlerts = $false
  $excel.ScreenUpdating = $false
  $excel.EnableEvents = $false
  $excel.AskToUpdateLinks = $false
  $excel.AutomationSecurity = 3 # msoAutomationSecurityForceDisable: no macros (an .xlsx has none anyway)

  # Open(FileName, UpdateLinks = 0: never, ReadOnly = false)
  $book = $excel.Workbooks.Open($spec.source, 0, $false)
  $excel.Calculation = -4135 # manual while writing, so 800 writes don't each recalculate

  foreach ($cell in $spec.cells) {
    $range = $book.Worksheets.Item($cell.sheet).Range($cell.address)
    $value = $cell.value
    if ($null -eq $value) {
      $null = $range.ClearContents()
    } elseif ($value -is [string] -and $value.StartsWith('=')) {
      $range.Formula = $value
    } elseif ($value -is [string]) {
      # The leading apostrophe keeps text as text: without it Excel would
      # turn "Jan" or "May 2027" into a date. It isn't stored in the value.
      $range.Value2 = "'" + $value
    } else {
      $range.Value2 = [double]$value
    }
  }

  # New upper limits for inputs whose real limit is a real figure: the same
  # rule with a made-up limit and message. Excel can't change a limit in
  # place, so the rule is read, deleted and added again with all its settings.
  foreach ($limit in $spec.limits) {
    $v = $book.Worksheets.Item($limit.sheet).Range($limit.address).Validation
    $kept = @{
      Type = $v.Type; AlertStyle = $v.AlertStyle; Operator = $v.Operator; Formula1 = $v.Formula1
      IgnoreBlank = $v.IgnoreBlank; InCellDropdown = $v.InCellDropdown; ShowInput = $v.ShowInput; ShowError = $v.ShowError
      InputTitle = $v.InputTitle; InputMessage = $v.InputMessage; ErrorTitle = $v.ErrorTitle
    }
    $v.Delete()
    $max = [string]$limit.max
    if ($kept.Operator -eq 1 -or $kept.Operator -eq 2) {
      # between / not between: the lower limit stays, the upper limit is new
      $v.Add($kept.Type, $kept.AlertStyle, $kept.Operator, $kept.Formula1, $max)
    } else {
      # less than, at most, and the rest: one limit, the new one
      $v.Add($kept.Type, $kept.AlertStyle, $kept.Operator, $max)
    }
    $v.IgnoreBlank = $kept.IgnoreBlank; $v.InCellDropdown = $kept.InCellDropdown
    $v.ShowInput = $kept.ShowInput; $v.ShowError = $kept.ShowError
    $v.InputTitle = $kept.InputTitle; $v.InputMessage = $kept.InputMessage; $v.ErrorTitle = $kept.ErrorTitle
    $v.ErrorMessage = $limit.message
  }

  $excel.Calculation = -4105 # automatic again, as saved in the file
  $excel.CalculateFull()
  $book.SaveAs($spec.output, 51) # 51: xlOpenXMLWorkbook, an ordinary .xlsx

  $org = ''
  try { $org = [string]$excel.OrganizationName } catch { }
  $result = @{ pid = [int]$excelPid; userName = [string]$excel.UserName; organization = $org }
} finally {
  if ($book) { $book.Close($false); $null = [System.Runtime.InteropServices.Marshal]::ReleaseComObject($book) }
  if ($excel) { $excel.Quit(); $null = [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
  # If our Excel hasn't closed within 10 seconds, stop it: only ours, by its process ID.
  if ($excelPid -gt 0) {
    $deadline = (Get-Date).AddSeconds(10)
    while ((Get-Process -Id $excelPid -ErrorAction SilentlyContinue) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 250 }
    if (Get-Process -Id $excelPid -ErrorAction SilentlyContinue) { Stop-Process -Id $excelPid -Force }
  }
}

$result | ConvertTo-Json -Compress
