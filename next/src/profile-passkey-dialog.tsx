export function ProfilePasskeyDialog({ name, onRemove }: { name: string; onRemove: () => void }) {
    return <div className="ovl"><div className="dlg cc"><span className="cic"><i className="mi dlx">delete_outline</i></span><h3>{`Remove the passkey '${name}'?`}</h3><p className="cbd">It will no longer sign you in. If it still shows in your device or password manager, delete it there too</p><div className="dbt"><a href="/profile/mine" className="btn q sm">Cancel</a><button className="btn sm" type="button" onClick={onRemove}>Remove passkey</button></div></div></div>;
}
