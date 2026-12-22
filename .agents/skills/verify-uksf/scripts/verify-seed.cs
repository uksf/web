#:package MongoDB.Driver@3.9.0
#:property PublishAot=false

using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using MongoDB.Bson;
using MongoDB.Driver;

if (args.Length != 4 || args[3] is not ("prepare" or "apply" or "running"))
{
    Console.Error.WriteLine("usage: verify-seed <settings-json> <run-id> <account-id> prepare|apply|running");
    return 2;
}

var settingsPath = args[0];
if (!File.Exists(settingsPath))
{
    Console.Error.WriteLine($"verify-seed: settings file {settingsPath} does not exist");
    return 2;
}

var runDir = Path.GetDirectoryName(Path.GetFullPath(settingsPath))!;
var connectionString = JsonDocument.Parse(File.ReadAllText(settingsPath)).RootElement.GetProperty("appSettings").GetProperty("connectionStrings").GetProperty("database").GetString()!;
var databaseName = MongoUrl.Create(connectionString).DatabaseName;
if (databaseName != "devLocal")
{
    Console.Error.WriteLine($"refusing: the API points at '{databaseName}', not 'devLocal'");
    return 3;
}

var runId = args[1];
if (!Regex.IsMatch(runId, "^v[0-9]{14}-[0-9a-f]{16}$") || !ObjectId.TryParse(args[2], out var accountId))
{
    Console.Error.WriteLine("refusing: the run id or account id is not a verify id");
    return 4;
}

var email = $"verify+{runId}@uksf-verify.invalid";
var manifestPath = Path.Combine(runDir, "fixture-writes.json");
var database = new MongoClient(connectionString).GetDatabase(databaseName);
var filter = Builders<BsonDocument>.Filter;
var accounts = database.GetCollection<BsonDocument>("accounts");
var account = await accounts.Find(filter.And(filter.Eq("_id", accountId), filter.Eq("email", email))).FirstOrDefaultAsync();
if (account is null)
{
    Console.Error.WriteLine($"refusing: {email} is not account {accountId}");
    return 5;
}

var owned = File.Exists(Path.Combine(runDir, "owned")) ? File.ReadAllLines(Path.Combine(runDir, "owned")) : [];
if (!owned.Contains("account"))
{
    Console.Error.WriteLine("refusing: fixtures require the run account to be owned so down deletes the promoted account");
    return 5;
}

JsonElement? Existing() => File.Exists(manifestPath) ? JsonDocument.Parse(File.ReadAllText(manifestPath)).RootElement : null;
string Text(JsonElement? manifest, string name, string fallback) =>
    manifest is { } m && m.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString()! : fallback;
bool Flag(JsonElement? manifest, string name) => manifest is { } m && m.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;
List<string> Strings(JsonElement? manifest, string name)
{
    if (manifest is not { } m || !m.TryGetProperty(name, out var list) || list.ValueKind != JsonValueKind.Array) return [];
    return list.EnumerateArray().Select(x => x.GetString()!).Where(x => !string.IsNullOrEmpty(x)).ToList();
}

var current = Existing();
if (args[3] == "prepare" && Flag(current, "applied"))
{
    Console.WriteLine(JsonSerializer.Serialize(new { prepared = true, wrote = false, alreadyApplied = true }));
    return 0;
}

if (args[3] == "prepare")
{
    var units = database.GetCollection<BsonDocument>("units");
    var zero = ObjectId.Parse("000000000000000000000000");
    var root = await units.Find(filter.Or(filter.Eq("parent", zero), filter.Eq("parent", BsonNull.Value), filter.Exists("parent", false))).FirstOrDefaultAsync();
    if (root is null) 
    {
        Console.Error.WriteLine("refusing: devLocal has no root unit to use as a read-only parent");
        return 5;
    }

    var usedPorts = new HashSet<int> { 4200, 5500, 47999 };
    foreach (var server in await database.GetCollection<BsonDocument>("gameServers").Find(FilterDefinition<BsonDocument>.Empty).ToListAsync())
    {
        if (server.TryGetValue("port", out var port)) usedPorts.Add(port.ToInt32());
        if (server.TryGetValue("apiPort", out var apiPort)) usedPorts.Add(apiPort.ToInt32());
    }
    var gamePort = 41000;
    while (usedPorts.Contains(gamePort) || usedPorts.Contains(gamePort + 1)) gamePort += 2;

    var buildNumbers = (await database.GetCollection<BsonDocument>("modpackBuilds").Find(FilterDefinition<BsonDocument>.Empty).Project(Builders<BsonDocument>.Projection.Include("buildNumber")).ToListAsync())
        .Select(x => x.GetValue("buildNumber", 0).ToInt32()).ToHashSet();
    var buildNumber = buildNumbers.Count == 0 ? 1 : buildNumbers.Max() + 1;

    var prepared = new Dictionary<string, object>
    {
        ["accountId"] = accountId.ToString(),
        ["applied"] = false,
        ["dischargeId"] = Text(current, "dischargeId", ObjectId.GenerateNewId().ToString()),
        ["dischargeItemId"] = Text(current, "dischargeItemId", ObjectId.GenerateNewId().ToString()),
        ["serverId"] = Text(current, "serverId", ObjectId.GenerateNewId().ToString()),
        ["buildId"] = Text(current, "buildId", ObjectId.GenerateNewId().ToString()),
        ["sharedUnitIds"] = Strings(current, "sharedUnitIds") is { Count: 2 } shared ? shared : new[] { ObjectId.GenerateNewId().ToString(), ObjectId.GenerateNewId().ToString() },
        ["takenUnitId"] = Text(current, "takenUnitId", ObjectId.GenerateNewId().ToString()),
        ["parentId"] = root["_id"].ToString(),
        ["parentBranch"] = root.GetValue("branch", 0).ToInt32(),
        ["gamePort"] = gamePort,
        ["apiPort"] = gamePort + 1,
        ["buildNumber"] = buildNumber,
        ["dischargeName"] = $"Verify {runId}",
        ["serverName"] = $"verify-{runId}",
        ["sharedName"] = $"verify-{runId}-shared",
        ["takenName"] = $"verify-{runId}-taken",
        ["steamLinks"] = Strings(current, "steamLinks")
    };
    await File.WriteAllTextAsync(manifestPath, JsonSerializer.Serialize(prepared));
    Console.WriteLine(JsonSerializer.Serialize(new { prepared = true, wrote = false, parentId = root["_id"].ToString(), gamePort, buildNumber }));
    return 0;
}

if (current is null || current.Value.GetProperty("accountId").GetString() != accountId.ToString())
{
    Console.Error.WriteLine("refusing: fixture ids were not recorded before the write");
    return 5;
}

var manifest = current.Value;
string Id(string name) => manifest.GetProperty(name).GetString()!;
if (args[3] == "running")
{
    var apiPort = manifest.GetProperty("apiPort").GetInt32();
    if (!Flag(current, "applied") || await database.GetCollection<BsonDocument>("gameServerLifecycleReports").CountDocumentsAsync(filter.Eq("_id", apiPort)) > 0)
    {
        Console.Error.WriteLine($"refusing: the fixtures are not applied, or a lifecycle report already exists for api port {apiPort}");
        return 5;
    }

    var running = Builders<BsonDocument>.Update.Set("processId", int.MaxValue).Set("processStartedAt", DateTime.UtcNow).Set("status.running", true);
    var updated = await database.GetCollection<BsonDocument>("gameServers").UpdateOneAsync(filter.And(filter.Eq("_id", ObjectId.Parse(Id("serverId"))), filter.Eq("apiPort", apiPort)), running);
    if (updated.MatchedCount != 1)
    {
        Console.Error.WriteLine($"refusing: server {Id("serverId")} does not exist at api port {apiPort}");
        return 5;
    }

    Console.WriteLine(JsonSerializer.Serialize(new { running = true, apiPort }));
    return 0;
}

var dischargeId = ObjectId.Parse(Id("dischargeId"));
var serverId = ObjectId.Parse(Id("serverId"));
var buildId = ObjectId.Parse(Id("buildId"));
var sharedIds = manifest.GetProperty("sharedUnitIds").EnumerateArray().Select(x => ObjectId.Parse(x.GetString()!)).ToList();
var takenId = ObjectId.Parse(Id("takenUnitId"));
var parentId = ObjectId.Parse(Id("parentId"));
var now = DateTime.UtcNow;

async Task Insert(string collection, BsonDocument document)
{
    var records = database.GetCollection<BsonDocument>(collection);
    if (await records.CountDocumentsAsync(filter.Eq("_id", document["_id"])) == 0) await records.InsertOneAsync(document);
}

if (!Flag(current, "applied"))
{
    await Insert("discharges", new BsonDocument
    {
        ["_id"] = dischargeId,
        ["accountId"] = accountId,
        ["name"] = Id("dischargeName"),
        ["reinstated"] = false,
        ["discharges"] = new BsonArray { new BsonDocument { ["_id"] = ObjectId.Parse(Id("dischargeItemId")), ["dischargedBy"] = "verify", ["rank"] = "Candidate", ["reason"] = $"verify-{runId}", ["role"] = "Recruit", ["timestamp"] = now, ["unit"] = "verify" } }
    });
    await Insert("gameServers", new BsonDocument
    {
        ["_id"] = serverId,
        ["name"] = Id("serverName"),
        ["port"] = manifest.GetProperty("gamePort").GetInt32(),
        ["apiPort"] = manifest.GetProperty("apiPort").GetInt32(),
        ["numberHeadlessClients"] = 0,
        ["profileName"] = "verify",
        ["hostName"] = Id("serverName"),
        ["password"] = $"verify-entry-{runId}",
        ["adminPassword"] = $"verify-admin-{runId}",
        ["environment"] = 2,
        ["serverOption"] = 0,
        ["order"] = 9000,
        ["mods"] = new BsonArray(),
        ["serverMods"] = new BsonArray(),
        ["headlessClients"] = new BsonArray(),
        ["status"] = new BsonDocument { ["running"] = false, ["launching"] = false, ["players"] = new BsonArray() }
    });
    await Insert("modpackBuilds", new BsonDocument
    {
        ["_id"] = buildId,
        ["builderId"] = accountId,
        ["buildNumber"] = manifest.GetProperty("buildNumber").GetInt32(),
        ["buildResult"] = 1,
        ["environment"] = 2,
        ["finished"] = true,
        ["running"] = false,
        ["isRebuild"] = false,
        ["version"] = $"verify-{runId}",
        ["startTime"] = now,
        ["endTime"] = now,
        ["commit"] = new BsonDocument { ["message"] = $"verify {runId}", ["author"] = "verify", ["branch"] = "verify", ["after"] = "", ["before"] = "", ["baseBranch"] = "" },
        ["steps"] = new BsonArray
        {
            new BsonDocument { ["name"] = "verify-step-1", ["index"] = 0, ["finished"] = true, ["running"] = false, ["buildResult"] = 1, ["logs"] = new BsonArray() },
            new BsonDocument { ["name"] = "verify-step-2", ["index"] = 1, ["finished"] = true, ["running"] = false, ["buildResult"] = 1, ["logs"] = new BsonArray() }
        }
    });
    var branch = manifest.GetProperty("parentBranch").GetInt32();
    for (var i = 0; i < sharedIds.Count; i++)
    {
        await Insert("units", Unit(sharedIds[i], Id("sharedName"), $"v{runId[^4..]}s{i}", parentId, branch));
    }
    await Insert("units", Unit(takenId, Id("takenName"), $"v{runId[^4..]}t", parentId, branch));
    await accounts.UpdateOneAsync(filter.And(filter.Eq("_id", accountId), filter.Eq("email", email)), Builders<BsonDocument>.Update.Set("admin", true).Set("membershipState", 2));
    var node = JsonNode.Parse(await File.ReadAllTextAsync(manifestPath))!;
    node["applied"] = true;
    await File.WriteAllTextAsync(manifestPath, node.ToJsonString());
}

Console.WriteLine(JsonSerializer.Serialize(new { applied = true, dischargeName = Id("dischargeName"), serverName = Id("serverName"), sharedName = Id("sharedName"), takenName = Id("takenName"), buildId = buildId.ToString() }));
return 0;

static BsonDocument Unit(ObjectId id, string name, string shortname, ObjectId parent, int branch) => new()
{
    ["_id"] = id,
    ["name"] = name,
    ["shortname"] = shortname,
    ["parent"] = parent,
    ["branch"] = branch,
    ["members"] = new BsonArray(),
    ["order"] = 9000,
    ["preferShortname"] = false,
    ["chainOfCommand"] = new BsonDocument()
};
