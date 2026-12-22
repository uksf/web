#:package MongoDB.Driver@3.9.0
#:property PublishAot=false

using System.Text.Json;
using MongoDB.Bson;
using MongoDB.Driver;

const string Email = "e2e.application.applicant@uksf-verify.invalid";
const string VisitorId = "e2e-application-applicant";
var usage = "usage: application-db <api-settings-json> seed-teamspeak|seed-steam|seed-discord|cleanup";
var seeds = new Dictionary<string, (string Field, BsonValue Value)>
{
    ["seed-teamspeak"] = ("teamspeakIdentities", new BsonArray { 999_001 }),
    ["seed-steam"] = ("steamname", "verify-applicant"),
    ["seed-discord"] = ("discordId", "100000000000000001")
};

if (args.Length != 2 || (!seeds.ContainsKey(args[1]) && args[1] != "cleanup") || !File.Exists(args[0]))
{
    Console.Error.WriteLine(usage);
    return 2;
}

var connectionString = JsonDocument.Parse(File.ReadAllText(args[0])).RootElement.GetProperty("appSettings").GetProperty("connectionStrings").GetProperty("database").GetString()!;
var databaseName = MongoUrl.Create(connectionString).DatabaseName;
if (databaseName != "devLocal")
{
    Console.Error.WriteLine($"refusing: the settings point at '{databaseName}', not 'devLocal'");
    return 3;
}

var database = new MongoClient(connectionString).GetDatabase(databaseName);
IMongoCollection<BsonDocument> Collection(string name) => database.GetCollection<BsonDocument>(name);
var filter = Builders<BsonDocument>.Filter;
var accounts = Collection("accounts");
var account = await accounts.Find(filter.Eq("email", Email)).FirstOrDefaultAsync();

if (seeds.TryGetValue(args[1], out var seed))
{
    if (account is null)
    {
        Console.Error.WriteLine($"no account with email {Email}");
        return 4;
    }
    await accounts.UpdateOneAsync(filter.Eq("_id", account["_id"]), Builders<BsonDocument>.Update.Set(seed.Field, seed.Value));
    Console.WriteLine(JsonSerializer.Serialize(new { seeded = account["_id"].ToString() }));
    return 0;
}

var removed = new Dictionary<string, long>();
async Task Delete(string name, FilterDefinition<BsonDocument> where) => removed[name] = (await Collection(name).DeleteManyAsync(where)).DeletedCount;

var codeValues = new BsonArray { Email };
if (account is not null)
{
    var id = account["_id"].AsObjectId;
    codeValues.Add(id.ToString());
    var application = account.GetValue("application", BsonNull.Value);
    var threads = application.IsBsonDocument
        ? new[] { "recruiterCommentThread", "applicationCommentThread" }.Select(x => application.AsBsonDocument.GetValue(x, BsonNull.Value)).Where(x => !x.IsBsonNull).Select(x => ObjectId.Parse(x.ToString()!)).ToList()
        : [];
    await Delete("commentThreads", filter.In("_id", threads));
    await Delete("notifications", filter.Or(filter.Eq("owner", id), filter.Eq("link", $"/recruitment/{id}")));
    await Delete("passkeys", filter.Eq("accountId", id));
}

var codes = await Collection("confirmationCodes").Find(filter.In("value", codeValues)).ToListAsync();
var codeJobs = codes.Select(x => JsonSerializer.Serialize(new object[] { x["_id"].ToString()! })).ToList();
await Delete("scheduledJobs", filter.And(filter.Eq("action", "ActionDeleteExpiredConfirmationCode"), filter.In("actionParameters", codeJobs)));
await Delete("confirmationCodes", filter.In("value", codeValues));
await Delete("applicationFunnelEvents", filter.Eq("visitorId", VisitorId));
await Delete("accounts", filter.Eq("email", Email));
var remaining = await accounts.CountDocumentsAsync(filter.Eq("email", Email));
Console.WriteLine(JsonSerializer.Serialize(new { removed, remaining }));
return remaining == 0 ? 0 : 1;
