$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
.\mvnw.cmd -B -ntp dependency:tree "-DoutputFile=target/tree.txt"
if ($LASTEXITCODE) {exit $LASTEXITCODE}
$queries = @(foreach ($line in Get-Content target/tree.txt | Select-Object -Skip 1) {
    if ($line -notmatch '([\w.-]+:[\w.-]+):\w+:(?:[^: ]+:)?([^: ]+):(compile|test|provided|runtime)\s*$') {throw "Unexpected dependency format $line"}
    @{package=@{ecosystem='Maven';name=$Matches[1]};version=$Matches[2]}
})
if (!$queries.Count) {throw 'Empty tree'}
$hits = @()
for ($i=0; $i -lt $queries.Count; $i+=100) {
    $batch=$queries[$i..([Math]::Min($i+99,$queries.Count-1))]
    for ($attempt=0; $attempt -lt 3; $attempt++) {
        try {
            $response=Invoke-RestMethod https://api.osv.dev/v1/querybatch -Method Post -ContentType application/json -Body (@{queries=@($batch)} | ConvertTo-Json -Depth 6) -TimeoutSec 30
            break
        } catch {
            if ($attempt -eq 2) { throw }
            Start-Sleep -Seconds (1 + $attempt)
        }
    }
    if ($response.results.Count -ne $batch.Count) {throw 'Incomplete response'}
    for ($j=0; $j -lt $batch.Count; $j++) {
        foreach ($v in $response.results[$j].vulns) {
            $hits += "$($batch[$j].package.name) $($batch[$j].version) $($v.id)"
        }
    }
}
"OSV checked $($queries.Count) Maven dependencies"
$hits
if ($hits) {exit 1}
