#:package MongoDB.Driver@3.9.0
#:package BCrypt.Net-Next@4.0.3
#:property PublishAot=false

using System.Text.Json;
using MongoDB.Bson;
using MongoDB.Driver;

const string RequiredDatabase = "devLocal";
const string NamePrefix = "E2E Info ";
const string usage = "usage: info-data <settings-json> seed <admin-email> <member-email> <password>|cleanup <admin-email> <member-email>";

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
if (!adminEmail.EndsWith("@uksf-verify.invalid") || !memberEmail.EndsWith("@uksf-verify.invalid"))
{
    Console.Error.WriteLine("refusing: test accounts must use @uksf-verify.invalid emails");
    return 3;
}

var database = new MongoClient(connectionString).GetDatabase(databaseName);
var accounts = database.GetCollection<BsonDocument>("accounts");
var boards = database.GetCollection<BsonDocument>("boards");
var folders = database.GetCollection<BsonDocument>("documentMetadata");
var notifications = database.GetCollection<BsonDocument>("notifications");
var filter = Builders<BsonDocument>.Filter;
var prefixed = filter.Regex("name", new BsonRegularExpression($"^{NamePrefix}"));

async Task Cleanup()
{
    var existing = await accounts.Find(filter.In("email", new[] { adminEmail, memberEmail })).ToListAsync();
    var ids = existing.Select(account => account["_id"].AsObjectId).ToList();
    await notifications.DeleteManyAsync(filter.In("owner", ids));
    var removedAccounts = (await accounts.DeleteManyAsync(filter.In("_id", ids))).DeletedCount;
    var removedBoards = (await boards.DeleteManyAsync(prefixed)).DeletedCount;
    var removedFolders = (await folders.DeleteManyAsync(prefixed)).DeletedCount;
    Console.WriteLine(JsonSerializer.Serialize(new { removedAccounts, removedBoards, removedFolders }));
}

await Cleanup();
if (args[1] == "cleanup")
{
    return 0;
}

var password = BCrypt.Net.BCrypt.HashPassword(args[4]);
var settingsDocument = new BsonDocument { { "notificationsEmail", false }, { "notificationsTeamspeak", false }, { "sr1Enabled", false } };
BsonDocument Account(ObjectId id, string email, string lastname, bool admin) => new()
{
    { "_id", id }, { "email", email }, { "password", password }, { "firstname", "Verify" }, { "lastname", lastname },
    { "membershipState", 2 }, { "rank", "Private" }, { "unitAssignment", "" }, { "roleAssignment", "" },
    { "nation", "GBR" }, { "dob", new DateTime(1995, 1, 1, 0, 0, 0, DateTimeKind.Utc) }, { "settings", settingsDocument }, { "rolePreferences", new BsonArray() },
    { "serviceRecord", new BsonArray() }, { "qualifications", new BsonDocument() }, { "trainings", new BsonArray() }, { "admin", admin }, { "superAdmin", false },
    { "militaryExperience", false }
};
var adminId = ObjectId.GenerateNewId();
var memberId = ObjectId.GenerateNewId();
await accounts.InsertManyAsync([Account(adminId, adminEmail, "InfoAdmin", true), Account(memberId, memberEmail, "InfoMember", false)]);
Console.WriteLine(JsonSerializer.Serialize(new { adminId = adminId.ToString(), memberId = memberId.ToString() }));
return 0;
