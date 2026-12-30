$ErrorActionPreference='Stop'
. ./local.ps1
function Wait-JanaHealth {
    $limit=[DateTime]::UtcNow.AddSeconds(75)
    do {
        Start-Sleep 2
        try {
            $r=Invoke-WebRequest http://127.0.0.1:18082/actuator/health -TimeoutSec 4
            if ($r.StatusCode -eq 200 -and [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) -eq '{"status":"UP"}') { "Health UP"; return }
        } catch { }
    } while ([DateTime]::UtcNow -lt $limit)
    throw "No healthy response"
}
docker image inspect jana-step1:local --format '{{.Size}} {{.Config.User}}'
docker run -d --name jana-smoke --network jana-foundation_default --memory 512m -p 127.0.0.1:18082:9090 `
    -e PORT=9090 -e SPRING_PROFILES_ACTIVE=dev -e SERVER_ADDRESS=0.0.0.0 `
    -e 'SPRING_DATASOURCE_URL=jdbc:postgresql://postgres:5432/janaseva?connectTimeout=4&socketTimeout=10' `
    -e SPRING_DATA_REDIS_HOST=redis -e JANA_DB_PASSWORD -e JANA_MIGRATION_PASSWORD -e JANA_REDIS_PASSWORD jana-step1:local
if($LASTEXITCODE){exit $LASTEXITCODE}
try {
    Wait-JanaHealth
    docker exec jana-smoke id
    docker stats --no-stream --format '{{.MemUsage}}' jana-smoke
    docker cp jana-smoke:/app/app.jar backend/target/image.jar
    if ($LASTEXITCODE) {throw 'Copy failed'}
    $entries=jar tf backend/target/image.jar
    $entries | Where-Object {$_ -match '^BOOT-INF/classes/.+[^/]$'}
    if($entries -match '\.(pem|p12|key|csv|xls[x]?|jsonl|parquet|pt|gguf|safetensors)$|\.env$'){throw 'Unexpected artifact'}
    docker stop -t 25 jana-smoke
    docker inspect --format '{{.State.ExitCode}} {{.State.OOMKilled}}' jana-smoke
    if ((docker inspect --format '{{.State.ExitCode}}' jana-smoke) -notin @("0","143")) {throw "Shutdown failed"}
    if (!(docker logs jana-smoke 2>&1 | Select-String -SimpleMatch "GracefulShutdown")) {throw "Shutdown event missing"}
    docker start jana-smoke
    Wait-JanaHealth
    if ((Invoke-WebRequest http://127.0.0.1:18082/internal -SkipHttpErrorCheck -TimeoutSec 5).StatusCode -ne 401) {throw "Unexpected internal response"}
} finally {
    docker stop -t 25 jana-smoke
    docker rm jana-smoke
}


