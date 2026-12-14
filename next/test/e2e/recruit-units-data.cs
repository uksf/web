#:package MongoDB.Driver@3.9.0
#:package BCrypt.Net-Next@4.0.3
#:property PublishAot=false

using System.Text.Json;
using MongoDB.Bson;
using MongoDB.Driver;

const string RequiredDatabase = "devLocal";
const string usage = "usage: recruit-units-data <settings-json> seed <recruiter-email> <applicant-email> <password>|cleanup <recruiter-email> <applicant-email>";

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

var recruiterEmail = args[2];
var applicantEmail = args[3];
if (!recruiterEmail.EndsWith("@uksf-verify.invalid") || !applicantEmail.EndsWith("@uksf-verify.invalid"))
{
    Console.Error.WriteLine("refusing: test accounts must use @uksf-verify.invalid emails");
    return 3;
}

var database = new MongoClient(connectionString).GetDatabase(databaseName);
var accounts = database.GetCollection<BsonDocument>("accounts");
var units = database.GetCollection<BsonDocument>("units");
var threads = database.GetCollection<BsonDocument>("commentThreads");
var notifications = database.GetCollection<BsonDocument>("notifications");
var variables = database.GetCollection<BsonDocument>("variables");
var filter = Builders<BsonDocument>.Filter;

var recruitmentVariable = await variables.Find(filter.Eq("key", "UNIT_ID_RECRUITMENT")).FirstAsync();
var recruitmentUnitId = ObjectId.Parse(recruitmentVariable["item"].ToString()!);

async Task Cleanup()
{
    var existing = await accounts.Find(filter.In("email", new[] { recruiterEmail, applicantEmail })).ToListAsync();
    foreach (var account in existing)
    {
        var id = account["_id"].AsObjectId;
        var application = account.GetValue("application", BsonNull.Value);
        if (application.IsBsonDocument)
        {
            var threadIds = new[] { "applicationCommentThread", "recruiterCommentThread" }.Select(name => application.AsBsonDocument.GetValue(name, BsonNull.Value)).Where(value => value.IsObjectId).ToList();
            await threads.DeleteManyAsync(filter.In("_id", threadIds));
        }
        await units.UpdateManyAsync(filter.AnyEq("members", id), Builders<BsonDocument>.Update.Pull("members", id));
        await notifications.DeleteManyAsync(filter.Or(filter.Eq("owner", id), filter.Regex("link", new BsonRegularExpression(id.ToString()))));
        await accounts.DeleteOneAsync(filter.Eq("_id", id));
    }
    Console.WriteLine(JsonSerializer.Serialize(new { removed = existing.Count }));
}

if (args[1] == "cleanup")
{
    await Cleanup();
    return 0;
}

await Cleanup();
var password = BCrypt.Net.BCrypt.HashPassword(args[4]);
var recruitmentUnit = await units.Find(filter.Eq("_id", recruitmentUnitId)).FirstAsync();
var leads = recruitmentUnit.GetValue("chainOfCommand", new BsonDocument()).AsBsonDocument.Elements.Where(element => element.Value.IsObjectId || element.Value.IsString).Select(element => ObjectId.Parse(element.Value.ToString()!)).ToArray();
var model = await accounts.Find(filter.In("_id", recruitmentUnit["members"].AsBsonArray)).FirstAsync();
var recruiterId = ObjectId.GenerateNewId();
var applicantId = ObjectId.GenerateNewId();
var recruiterThread = ObjectId.GenerateNewId();
var applicationThread = ObjectId.GenerateNewId();
var settingsDocument = new BsonDocument { { "notificationsEmail", false }, { "notificationsTeamspeak", false }, { "sr1Enabled", false } };

await accounts.InsertOneAsync(new BsonDocument
{
    { "_id", recruiterId }, { "email", recruiterEmail }, { "password", password }, { "firstname", "Verify" }, { "lastname", "Recruiter" },
    { "membershipState", 2 }, { "rank", model.GetValue("rank", "Private") }, { "unitAssignment", model.GetValue("unitAssignment", "") }, { "roleAssignment", model.GetValue("roleAssignment", "") },
    { "nation", "GBR" }, { "dob", new DateTime(1995, 1, 1, 0, 0, 0, DateTimeKind.Utc) }, { "settings", settingsDocument }, { "rolePreferences", new BsonArray() }, { "serviceRecord", new BsonArray() },
    { "qualifications", new BsonDocument() }, { "trainings", new BsonArray() }, { "admin", false }, { "superAdmin", false }, { "militaryExperience", false }
});
await units.UpdateOneAsync(filter.Eq("_id", recruitmentUnitId), Builders<BsonDocument>.Update.AddToSet("members", recruiterId));
await threads.InsertManyAsync([
    new BsonDocument { { "_id", recruiterThread }, { "authors", new BsonArray(leads) }, { "comments", new BsonArray() }, { "mode", 1 } },
    new BsonDocument { { "_id", applicationThread }, { "authors", new BsonArray { applicantId } }, { "comments", new BsonArray() }, { "mode", 1 } }
]);
await accounts.InsertOneAsync(new BsonDocument
{
    { "_id", applicantId }, { "email", applicantEmail }, { "password", password }, { "firstname", "Verify" }, { "lastname", "Applicant" },
    { "membershipState", 1 }, { "rank", "Candidate" }, { "unitAssignment", "" }, { "roleAssignment", "" }, { "nation", "GBR" },
    { "dob", new DateTime(1998, 3, 12, 0, 0, 0, DateTimeKind.Utc) }, { "settings", settingsDocument }, { "reference", "Reddit" }, { "militaryExperience", false },
    { "background", "Verify applicant background" }, { "armaExperience", "About 1,200 hours" }, { "unitsExperience", "None" }, { "rolePreferences", new BsonArray { "NCO" } },
    { "serviceRecord", new BsonArray() }, { "qualifications", new BsonDocument() }, { "trainings", new BsonArray() }, { "admin", false }, { "superAdmin", false },
    { "application", new BsonDocument { { "applicationCommentThread", applicationThread }, { "recruiterCommentThread", recruiterThread }, { "dateCreated", DateTime.UtcNow.AddDays(-2) }, { "dateAccepted", DateTime.MinValue }, { "ratings", new BsonDocument() }, { "recruiter", recruiterId }, { "state", 2 } } }
});
Console.WriteLine(JsonSerializer.Serialize(new { recruiterId = recruiterId.ToString(), applicantId = applicantId.ToString() }));
return 0;
