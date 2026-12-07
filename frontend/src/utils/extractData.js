export const extractData = (data, type) => {

    if (type === 'role') {
        return data.map(data => ({
            label: data.role,
            value: data.role,
            id: data.rid
        }))
    } else if (type === 'buildings') {
        return data.map(data => ({
            building_id: data.building_id,
            building_name: data.building_name
        }))
    } else {
        return data.map(data => data[type]);
    }

};