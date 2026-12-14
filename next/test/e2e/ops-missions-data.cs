#:package MongoDB.Driver@3.9.0
#:package BCrypt.Net-Next@4.0.3
#:property PublishAot=false

using System.Text.Json;
using MongoDB.Bson;
using MongoDB.Driver;

const string RequiredDatabase = "devLocal";
const string CampaignPrefix = "e2e ops-missions";
const string usage = "usage: ops-missions-data <settings-json> seed <admin-email> <member-email> <password>|cleanup <admin-email> <member-email>";

if (args.Length < 4 || (args[1] == "seed" && args.Length < 5) || (args[1] != "seed" && args[1] != "cleanup"))
{
    Console.Error.WriteLine(usage);
    return 2;
}

var settings = JsonDocument.Parse(File.ReadAllText(args[0]));
var connectionString = settings.RootElement.GetProperty("appSettings").GetProperty("connectionStrings").GetProperty("database").GetString()!;
var databaseName = MongoUrl.Create(connectionString).DatabaseName;
if (databaseName != RequiredDatabase)
{
    Console.Error.WriteLine($"refusing: the settings point at '{databaseName}', not '{RequiredDatabase}'");
    return 3;
}

var adminEmail = args[2];
var memberEmail = args[3];
if (!adminEmail.StartsWith("e2e.ops-missions.") || !memberEmail.StartsWith("e2e.ops-missions.") || !adminEmail.EndsWith("@uksf-verify.invalid") || !memberEmail.EndsWith("@uksf-verify.invalid"))
{
    Console.Error.WriteLine("refusing: test accounts must be e2e.ops-missions.<role>@uksf-verify.invalid");
    return 3;
}

var database = new MongoClient(connectionString).GetDatabase(databaseName);
var accounts = database.GetCollection<BsonDocument>("accounts");
var notifications = database.GetCollection<BsonDocument>("notifications");
var campaigns = database.GetCollection<BsonDocument>("campaigns");
var operations = database.GetCollection<BsonDocument>("operations");
var missions = database.GetCollection<BsonDocument>("campaignMissions");
var intel = database.GetCollection<BsonDocument>("intelPages");
var filter = Builders<BsonDocument>.Filter;

var leftCampaigns = (await campaigns.Find(filter.Regex("name", new BsonRegularExpression($"^{CampaignPrefix}"))).ToListAsync()).Select(item => item["_id"]).ToList();
var leftOperations = (await operations.Find(filter.In("campaignId", leftCampaigns)).ToListAsync()).Select(item => item["_id"]).ToList();
var leftMissions = (await missions.Find(filter.In("operationId", leftOperations)).ToListAsync()).Select(item => item["_id"]).ToList();
var owners = leftCampaigns.Concat(leftOperations).Concat(leftMissions).SelectMany(id => new BsonValue[] { id, id.ToString()! }).ToList();
var removedIntel = (await intel.DeleteManyAsync(filter.In("ownerId", owners))).DeletedCount;
var removedMissions = (await missions.DeleteManyAsync(filter.In("_id", leftMissions))).DeletedCount;
var removedOperations = (await operations.DeleteManyAsync(filter.In("_id", leftOperations))).DeletedCount;
var removedCampaigns = (await campaigns.DeleteManyAsync(filter.In("_id", leftCampaigns))).DeletedCount;

var existing = await accounts.Find(filter.In("email", new[] { adminEmail, memberEmail })).ToListAsync();
foreach (var account in existing)
{
    var id = account["_id"].AsObjectId;
    await notifications.DeleteManyAsync(filter.Eq("owner", id));
    await accounts.DeleteOneAsync(filter.Eq("_id", id));
}

if (args[1] == "cleanup")
{
    Console.WriteLine(JsonSerializer.Serialize(new { accounts = existing.Count, campaigns = removedCampaigns, operations = removedOperations, missions = removedMissions, intel = removedIntel }));
    return 0;
}

var password = BCrypt.Net.BCrypt.HashPassword(args[4]);
var settingsDocument = new BsonDocument { { "notificationsEmail", false }, { "notificationsTeamspeak", false }, { "sr1Enabled", false } };
BsonDocument Account(ObjectId id, string email, string lastname, bool admin) => new()
{
    { "_id", id }, { "email", email }, { "password", password }, { "firstname", "Verify" }, { "lastname", lastname },
    { "membershipState", 2 }, { "rank", "Private" }, { "unitAssignment", "" }, { "roleAssignment", "" },
    { "nation", "GBR" }, { "dob", new DateTime(1995, 1, 1, 0, 0, 0, DateTimeKind.Utc) }, { "settings", settingsDocument }, { "rolePreferences", new BsonArray() }, { "serviceRecord", new BsonArray() },
    { "qualifications", new BsonDocument() }, { "trainings", new BsonArray() }, { "admin", admin }, { "superAdmin", false }, { "militaryExperience", false },
    { "steamname", admin ? "76561190000000001" : "76561190000000002" }
};
var adminId = ObjectId.GenerateNewId();
var memberId = ObjectId.GenerateNewId();
await accounts.InsertManyAsync([Account(adminId, adminEmail, "Opsadmin", true), Account(memberId, memberEmail, "Opsmember", false)]);
Console.WriteLine(JsonSerializer.Serialize(new { adminId = adminId.ToString(), memberId = memberId.ToString() }));
return 0;
