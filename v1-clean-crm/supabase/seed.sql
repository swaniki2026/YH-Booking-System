insert into branches (name) values
 ('Hadapsar RedWing'),('Service RedWing'),('Service BigWing'),('Izeil office'),
 ('BigWing Sales'),('Phursungi'),('Wadki ESD Godown')
on conflict (name) do nothing;

insert into financiers (name) values ('HDFC Bank'),('Bajaj Finance'),('IDFC First Bank') on conflict (name) do nothing;
insert into vehicle_models (name,model_group) values ('Activa 6G','Scooter'),('Dio','Scooter'),('Unicorn','Commuter'),('Shine','Commuter') on conflict (name) do nothing;
insert into colours (name) values ('Pearl White'),('Metallic Grey'),('Gloss Red'),('Matte Black') on conflict (name) do nothing;
insert into accessories (name) values ('Helmet'),('Seat cover'),('Foot rest') on conflict (name) do nothing;

insert into group_permissions (group_name,permission) values
 ('Sales','booking.view'),('Sales','booking.create'),('Sales','booking.edit'),
 ('Back Office','booking.view'),('Back Office','rto.record'),('Back Office','tax_receipt.upload'),('Back Office','hsrp.receive'),
 ('Accounts','booking.view'),('Accounts','accounts.verify'),('Accounts','accounts.clear'),('Accounts','accounts.confirm_paid'),('Accounts','tax.record'),
 ('Data Entry','booking.view'),('Data Entry','data_entry.upload'),
 ('PDI','booking.view'),('PDI','pdi.confirm'),
 ('Management','booking.view'),('Management','reports.view'),
 ('Admin','admin.manage')
on conflict do nothing;
